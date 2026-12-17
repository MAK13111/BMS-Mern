import runInTransaction from '../../shared/utils/transaction.js';
import { customersService as defaultCustomersService } from '../customers/index.js';
import { inventoryService as defaultInventoryService } from '../inventory/index.js';
import { partiesService as defaultPartiesService } from '../parties/index.js';
import { salesService as defaultSalesService } from '../sales/index.js';
import { duplicateReturnBarcode, partyRequiredForReturn } from './returns.errors.js';
import { emitPurchaseReturnCreated, emitSalesReturnCreated } from './returns.events.js';
import ReturnBill from './returns.model.js';

function toReturnDto(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    returnNumber: plain.returnNumber,
    returnType: plain.returnType,
    returnDate: plain.returnDate,
    originalSaleBillId: plain.originalSaleBillId ? String(plain.originalSaleBillId) : null,
    partyId: plain.partyId ? String(plain.partyId) : null,
    partyName: plain.partyNameSnapshot || '',
    customerId: plain.customerId ? String(plain.customerId) : null,
    isCreditReturn: Boolean(plain.isCreditReturn),
    reason: plain.reason,
    items: plain.items.map((item) => ({
      ...item,
      unitBarcodeId: item.unitBarcodeId ? String(item.unitBarcodeId) : null,
    })),
    totalAmountPaise: plain.totalAmountPaise,
    createdBy: String(plain.createdBy),
    createdAt: plain.createdAt || null,
  };
}

/**
 * Factory creating the returns service (FR-08 Purchase Returns & FR-14 Sales Returns).
 */
export function createReturnsService(
  ReturnModel = ReturnBill,
  inventorySvc = defaultInventoryService,
  partiesSvc = defaultPartiesService,
  salesSvc = defaultSalesService,
  txRunner = runInTransaction,
  customersSvc = defaultCustomersService
) {
  async function createPurchaseReturn(payload, actor) {
    const party = await partiesSvc.getPartyById(payload.partyId);
    if (!party) {
      throw partyRequiredForReturn();
    }

    const seen = new Set();
    const resolvedUnits = [];
    for (const rawBarcode of payload.barcodes) {
      const normalized = rawBarcode.trim().toUpperCase();
      if (seen.has(normalized)) {
        throw duplicateReturnBarcode(normalized);
      }
      seen.add(normalized);
      const unit = await inventorySvc.lookupAvailableBarcode(normalized);
      resolvedUnits.push(unit);
    }

    const items = resolvedUnits.map((unit) => ({
      stockSource: 'NEW',
      unitBarcodeId: unit.id,
      purchaseBillId: unit.purchaseBillId || null,
      barcode: unit.barcode,
      itemName: unit.itemName,
      size: unit.size,
      quantity: 1,
      unitAmountPaise: unit.buyRatePaise,
      lineTotalPaise: unit.buyRatePaise,
    }));

    const totalAmountPaise = items.reduce((sum, item) => sum + item.lineTotalPaise, 0);

    const createdBill = await txRunner(async (session) => {
      const { startSeq } = await inventorySvc.reserveSequence('purchase_return', 1, session);
      const returnNumber = `PR-${String(startSeq).padStart(4, '0')}`;

      const createdArr = await ReturnModel.create(
        [
          {
            returnNumber,
            returnType: 'PURCHASE_RETURN',
            returnDate: payload.returnDate,
            partyId: party.id,
            partyNameSnapshot: party.name,
            reason: payload.reason.trim(),
            items,
            totalAmountPaise,
            createdBy: actor.id,
          },
        ],
        session ? { session } : undefined
      );
      const created = Array.isArray(createdArr) ? createdArr[0] : createdArr;

      await inventorySvc.markUnitsReturnedToSupplier({
        unitBarcodeIds: resolvedUnits.map((u) => u.id),
        purchaseReturnBillId: created._id,
        session,
      });

      return toReturnDto(created);
    });

    emitPurchaseReturnCreated(createdBill, actor);
    return createdBill;
  }

  /**
   * Processes a customer Sales Return by original sale bill lookup or sold barcode scan (FR-14).
   */
  async function createSalesReturn(payload, actor) {
    const createdBill = await txRunner(async (session) => {
      let originalSaleBillId = payload.saleBillId || null;
      let customerId = null;
      let isCreditReturn = false;
      let restoredItems = [];
      // Credited-bill returns reduce the customer's outstanding credit balance (FR-14, Rule 12).
      const creditAdjustments = new Map();
      const addCreditAdjustment = (custId, amountPaise) => {
        if (!custId || !amountPaise) return;
        creditAdjustments.set(custId, (creditAdjustments.get(custId) || 0) + amountPaise);
      };

      if (originalSaleBillId && payload.items?.length > 0) {
        const res = await salesSvc.recordReturnedQuantities({
          saleBillId: originalSaleBillId,
          returnLines: payload.items,
          session,
        });
        customerId = res.bill.customerId || null;
        restoredItems = res.restoredItems;
        if (res.bill.paymentCategory === 'Credited') {
          isCreditReturn = true;
        }
        if (res.bill.paymentCategory === 'Credited' && customerId) {
          addCreditAdjustment(
            customerId,
            restoredItems.reduce((sum, it) => sum + (it.lineTotalPaise || 0), 0)
          );
        }
      } else {
        const seen = new Set();
        const barcodeUnits = [];
        for (const rawBarcode of payload.barcodes || []) {
          const code = rawBarcode.trim().toUpperCase();
          if (seen.has(code)) throw duplicateReturnBarcode(code);
          seen.add(code);
          barcodeUnits.push(await inventorySvc.lookupSoldBarcode(code));
        }

        const firstSaleBill = barcodeUnits[0]?.saleBillId || null;
        originalSaleBillId = firstSaleBill;

        for (const unit of barcodeUnits) {
          if (unit.saleBillId) {
            const sale = await salesSvc.getSaleById(unit.saleBillId, actor);
            customerId = customerId || sale.customerId || null;
            if (sale.paymentCategory === 'Credited') {
              isCreditReturn = true;
            }
            const idx = sale.items.findIndex((i) => i.unitBarcodeId === unit.unitBarcodeId);
            if (idx >= 0) {
              const res = await salesSvc.recordReturnedQuantities({
                saleBillId: sale.id,
                returnLines: [{ itemIndex: idx, quantity: 1 }],
                session,
              });
              restoredItems.push(...res.restoredItems);
              if (sale.paymentCategory === 'Credited' && customerId) {
                addCreditAdjustment(
                  customerId,
                  res.restoredItems.reduce((sum, it) => sum + (it.lineTotalPaise || 0), 0)
                );
              }
              continue;
            }
          }

          restoredItems.push({
            stockSource: 'NEW',
            unitBarcodeId: unit.unitBarcodeId,
            barcode: unit.barcode,
            itemName: unit.itemName,
            size: unit.size || '',
            quantity: 1,
            unitAmountPaise: unit.mrpPaise,
            lineTotalPaise: unit.mrpPaise,
          });
        }
      }

      await inventorySvc.restoreStockUnits({ items: restoredItems, session });

      const { startSeq } = await inventorySvc.reserveSequence('sales_return', 1, session);
      const returnNumber = `SR-${String(startSeq).padStart(4, '0')}`;
      const totalAmountPaise = restoredItems.reduce((sum, item) => sum + item.lineTotalPaise, 0);

      const createdArr = await ReturnModel.create(
        [
          {
            returnNumber,
            returnType: 'SALES_RETURN',
            returnDate: payload.returnDate,
            originalSaleBillId,
            customerId,
            isCreditReturn,
            reason: payload.reason.trim(),
            items: restoredItems,
            totalAmountPaise,
            createdBy: actor.id,
          },
        ],
        session ? { session } : undefined
      );
      const created = Array.isArray(createdArr) ? createdArr[0] : createdArr;

      for (const [custId, amountPaise] of creditAdjustments.entries()) {
        await customersSvc.adjustCreditBalance(custId, -amountPaise, session);
      }

      return toReturnDto(created);
    });

    emitSalesReturnCreated(createdBill, actor);
    return createdBill;
  }

  async function listReturnsByType(
    returnType,
    { search = '', startDate = '', endDate = '', page = 1, limit = 25 } = {}
  ) {
    const query = { returnType };
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { returnNumber: regex },
        { partyNameSnapshot: regex },
        { reason: regex },
      ];
    }
    if (startDate || endDate) {
      query.returnDate = {};
      if (startDate) query.returnDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.returnDate.$lte = end;
      }
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      ReturnModel.find(query).sort({ returnDate: -1, createdAt: -1 }).skip(skip).limit(limit),
      ReturnModel.countDocuments(query),
    ]);

    return {
      items: docs.map(toReturnDto),
      pagination: { page, limit, total },
    };
  }

  const listPurchaseReturns = (filters) => listReturnsByType('PURCHASE_RETURN', filters);
  const listSalesReturns = (filters) => listReturnsByType('SALES_RETURN', filters);

  async function listSalesReturnsByCustomerId(customerId) {
    const docs = await ReturnModel.find({
      returnType: 'SALES_RETURN',
      customerId,
    }).sort({ returnDate: -1 });
    return docs.map(toReturnDto);
  }

  return {
    createPurchaseReturn,
    listPurchaseReturns,
    createSalesReturn,
    listSalesReturns,
    listSalesReturnsByCustomerId,
  };
}

const returnsService = createReturnsService();
export default returnsService;
