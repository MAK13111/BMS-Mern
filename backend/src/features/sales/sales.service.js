import runInTransaction from '../../shared/utils/transaction.js';
import { customersService as defaultCustomersService } from '../customers/index.js';
import { inventoryService as defaultInventoryService } from '../inventory/index.js';
import {
  discountLimitExceeded,
  duplicateBillNumber,
  invalidPaymentSplit,
  negativeDiscountBlocked,
  returnQtyExceeded,
  saleNotFound,
} from './sales.errors.js';
import { emitSaleCreated, emitSaleUpdated } from './sales.events.js';
import SaleBill from './sales.model.js';

function toSaleDto(doc, includeCost = true) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const remainingPaise =
    plain.paymentCategory === 'Cash'
      ? 0
      : Math.max(0, plain.netPayablePaise - (plain.upfrontPaidPaise || 0));

  return {
    id: String(plain._id),
    billNumber: plain.billNumber,
    billDate: plain.billDate,
    customerId: plain.customerId ? String(plain.customerId) : null,
    customerSnapshot: plain.customerSnapshot,
    paymentMode: plain.paymentMode,
    paymentCategory: plain.paymentCategory,
    cashPaidPaise: plain.cashPaidPaise || 0,
    onlinePaidPaise: plain.onlinePaidPaise || 0,
    upfrontPaidPaise: plain.upfrontPaidPaise || 0,
    remainingPaise,
    dueDate: plain.dueDate || null,
    items: plain.items.map((item) => ({
      stockSource: item.stockSource,
      unitBarcodeId: item.unitBarcodeId ? String(item.unitBarcodeId) : null,
      oldDataItemId: item.oldDataItemId ? String(item.oldDataItemId) : null,
      barcode: item.barcode || '',
      itemId: item.itemId ? String(item.itemId) : null,
      itemName: item.itemName,
      size: item.size || '',
      ...(includeCost ? { costPricePaise: item.costPricePaise || 0 } : {}),
      mrpPaise: item.mrpPaise,
      quantity: item.quantity,
      returnedQty: item.returnedQty || 0,
      overridePricePaise: item.overridePricePaise ?? null,
      lineTotalPaise: item.lineTotalPaise,
    })),
    subtotalPaise: plain.subtotalPaise,
    discountBps: plain.discountBps,
    discountAmountPaise: plain.discountAmountPaise,
    netPayablePaise: plain.netPayablePaise,
    createdBy: String(plain.createdBy),
    createdByUsername: plain.createdByUsername || '',
    createdAt: plain.createdAt || null,
  };
}

function canSeeCost(actor) {
  return actor?.role === 'Admin' || actor?.permissions?.canViewCostPrice === true;
}

function enforceStaffDiscountLimit(actor, subtotalPaise, totalDiscountPaise) {
  if (!actor || actor.role === 'Admin' || subtotalPaise <= 0) return;
  const maxPct = Number(actor.permissions?.maxDiscountPct ?? 10);
  const appliedPct = (totalDiscountPaise * 100) / subtotalPaise;
  if (appliedPct - maxPct > 0.01) {
    throw discountLimitExceeded(maxPct);
  }
}

/**
 * Factory creating the sales POS service (FR-09, FR-10, FR-11, FR-12, FR-30).
 */
export function createSalesService(
  SaleModel = SaleBill,
  inventorySvc = defaultInventoryService,
  customersSvc = defaultCustomersService,
  txRunner = runInTransaction
) {
  function computeBillTotals(items, billDiscountPaise) {
    let mrpSubtotalPaise = 0;
    let overrideSubtotalPaise = 0;

    const computedItems = items.map((item) => {
      const qty = item.stockSource === 'NEW' ? 1 : item.quantity;
      const baseLine = qty * item.mrpPaise;
      mrpSubtotalPaise += baseLine;

      if (item.overridePricePaise !== null && item.overridePricePaise !== undefined) {
        if (item.overridePricePaise < 0) {
          throw negativeDiscountBlocked('Item price override cannot be negative');
        }
        const lineTotalPaise = qty * item.overridePricePaise;
        overrideSubtotalPaise += lineTotalPaise;
        return { ...item, quantity: qty, lineTotalPaise };
      }

      overrideSubtotalPaise += baseLine;
      return { ...item, quantity: qty, lineTotalPaise: baseLine };
    });

    const discountAmountPaise = Math.max(0, Number(billDiscountPaise) || 0);
    if (discountAmountPaise > overrideSubtotalPaise) {
      throw negativeDiscountBlocked(
        'Discount cannot exceed bill subtotal or produce a negative total'
      );
    }

    const netPayablePaise = overrideSubtotalPaise - discountAmountPaise;
    const totalDiscountFromMrp = Math.max(0, mrpSubtotalPaise - netPayablePaise);
    const discountBps =
      mrpSubtotalPaise > 0 ? Math.round((discountAmountPaise * 10000) / overrideSubtotalPaise) : 0;

    return {
      computedItems,
      subtotalPaise: overrideSubtotalPaise,
      mrpSubtotalPaise,
      discountAmountPaise,
      discountBps,
      netPayablePaise,
      totalDiscountFromMrp,
    };
  }

  async function createSale(payload, actor) {
    const totals = computeBillTotals(payload.items, payload.discountAmountPaise);
    enforceStaffDiscountLimit(actor, totals.mrpSubtotalPaise, totals.totalDiscountFromMrp);

    let paymentMode = payload.paymentMode;
    let paymentCategory = paymentMode === 'Partial' ? 'Credited' : 'Cash';
    let cashPaidPaise = 0;
    let onlinePaidPaise = 0;
    let upfrontPaidPaise = totals.netPayablePaise;
    let convertedToCash = false;

    if (paymentMode === 'Cash') {
      cashPaidPaise = totals.netPayablePaise;
    } else if (paymentMode === 'Online') {
      onlinePaidPaise = totals.netPayablePaise;
    } else if (paymentMode === 'Split') {
      cashPaidPaise = payload.cashPaidPaise || 0;
      onlinePaidPaise = payload.onlinePaidPaise || 0;
      if (cashPaidPaise + onlinePaidPaise !== totals.netPayablePaise) {
        throw invalidPaymentSplit('Split Cash + Online payments must equal Net Payable');
      }
    } else if (paymentMode === 'Partial') {
      upfrontPaidPaise = payload.upfrontPaidPaise || 0;
      if (upfrontPaidPaise > totals.netPayablePaise) {
        throw invalidPaymentSplit('Upfront paid amount cannot exceed Net Payable');
      }
      // Business Rule 4: Full upfront payment on Partial auto-converts to Cash
      if (upfrontPaidPaise === totals.netPayablePaise) {
        paymentMode = 'Cash';
        paymentCategory = 'Cash';
        cashPaidPaise = totals.netPayablePaise;
        convertedToCash = true;
      } else {
        cashPaidPaise = upfrontPaidPaise;
      }
    }

    const bill = await txRunner(async (session) => {
      let billNumber = (payload.billNumber || '').trim();
      if (billNumber) {
        const dup = await SaleModel.findOne(
          { billNumber },
          null,
          session ? { session } : undefined
        );
        if (dup) throw duplicateBillNumber(billNumber);
      } else {
        const { startSeq } = await inventorySvc.reserveSequence('sale_bill', 1, session);
        billNumber = `SB-${String(startSeq).padStart(4, '0')}`;
      }

      const customer = await customersSvc.findOrCreateForTransaction({
        name: payload.customerName,
        phone: payload.customerPhone,
        session,
      });

      if (paymentCategory === 'Credited' && customer) {
        const creditDelta = totals.netPayablePaise - upfrontPaidPaise;
        await customersSvc.adjustCreditBalance(customer.id, creditDelta, session);
      }

      const createdArr = await SaleModel.create(
        [
          {
            billNumber,
            billDate: payload.billDate,
            customerId: customer?.id || null,
            customerSnapshot: {
              name: payload.customerName?.trim() || customer?.name || 'Walk-in Customer',
              phone: payload.customerPhone?.trim() || customer?.phone || '',
            },
            paymentMode,
            paymentCategory,
            cashPaidPaise,
            onlinePaidPaise,
            upfrontPaidPaise,
            dueDate: paymentCategory === 'Credited' ? payload.dueDate || null : null,
            items: totals.computedItems,
            subtotalPaise: totals.subtotalPaise,
            discountBps: totals.discountBps,
            discountAmountPaise: totals.discountAmountPaise,
            netPayablePaise: totals.netPayablePaise,
            createdBy: actor.id,
            createdByUsername: actor.username || '',
          },
        ],
        session ? { session } : undefined
      );
      const created = Array.isArray(createdArr) ? createdArr[0] : createdArr;

      await inventorySvc.markStockSold({
        items: totals.computedItems,
        saleBillId: created._id,
        session,
      });

      return toSaleDto(created, canSeeCost(actor));
    });

    emitSaleCreated(bill, actor);
    return { bill, convertedToCash };
  }

  async function listSales(
    { paymentCategory, search = '', startDate = '', endDate = '', page = 1, limit = 25 } = {},
    actor
  ) {
    const query = { isDeleted: false };
    if (paymentCategory) query.paymentCategory = paymentCategory;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { billNumber: regex },
        { 'customerSnapshot.name': regex },
        { 'customerSnapshot.phone': regex },
      ];
    }
    if (startDate || endDate) {
      query.billDate = {};
      if (startDate) query.billDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.billDate.$lte = end;
      }
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      SaleModel.find(query).sort({ billDate: -1, createdAt: -1 }).skip(skip).limit(limit),
      SaleModel.countDocuments(query),
    ]);

    const includeCost = canSeeCost(actor);
    return {
      items: docs.map((d) => toSaleDto(d, includeCost)),
      pagination: { page, limit, total },
    };
  }

  async function getSaleById(id, actor) {
    const doc = await SaleModel.findOne({ _id: id, isDeleted: false });
    if (!doc) throw saleNotFound();
    return toSaleDto(doc, canSeeCost(actor));
  }

  async function updateSale(id, updates, actor) {
    const dto = await runInTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      const target = await SaleModel.findOne({ _id: id, isDeleted: false }, null, opts);
      if (!target) throw saleNotFound();

      const prevNet = target.netPayablePaise;

      if (updates.billNumber && updates.billNumber !== target.billNumber) {
        const dup = await SaleModel.findOne(
          {
            billNumber: updates.billNumber,
            _id: { $ne: target._id },
          },
          null,
          opts
        );
        if (dup) throw duplicateBillNumber(updates.billNumber);
        target.billNumber = updates.billNumber;
      }

      if (updates.billDate !== undefined) target.billDate = updates.billDate;
      if (updates.customerName !== undefined) {
        target.customerSnapshot.name = updates.customerName.trim() || 'Walk-in Customer';
      }
      if (updates.customerPhone !== undefined) {
        target.customerSnapshot.phone = updates.customerPhone.trim();
      }

      const plainItems = target.items.map((item) =>
        typeof item.toObject === 'function' ? item.toObject() : { ...item }
      );
      if (Array.isArray(updates.itemOverrides)) {
        for (const ov of updates.itemOverrides) {
          if (plainItems[ov.index]) {
            plainItems[ov.index].overridePricePaise = ov.overridePricePaise;
          }
        }
      }

      const nextDiscount =
        updates.discountAmountPaise !== undefined
          ? updates.discountAmountPaise
          : target.discountAmountPaise;
      const totals = computeBillTotals(plainItems, nextDiscount);
      enforceStaffDiscountLimit(actor, totals.mrpSubtotalPaise, totals.totalDiscountFromMrp);

      target.items = totals.computedItems;
      target.subtotalPaise = totals.subtotalPaise;
      target.discountAmountPaise = totals.discountAmountPaise;
      target.discountBps = totals.discountBps;
      target.netPayablePaise = totals.netPayablePaise;

      if (target.paymentCategory === 'Cash') {
        target.upfrontPaidPaise = totals.netPayablePaise;
        if (target.paymentMode === 'Cash') target.cashPaidPaise = totals.netPayablePaise;
        if (target.paymentMode === 'Online') target.onlinePaidPaise = totals.netPayablePaise;
      } else if (target.customerId) {
        await customersSvc.adjustCreditBalance(
          String(target.customerId),
          totals.netPayablePaise - prevNet,
          session
        );
      }

      await target.save(opts);
      return toSaleDto(target, canSeeCost(actor));
    });
    emitSaleUpdated(dto, actor);
    return dto;
  }

  /**
   * Records returned quantities on an original sale bill inside a Sales Return transaction (FR-14).
   */
  async function recordReturnedQuantities({ saleBillId, returnLines, session = null }) {
    const bill = await SaleModel.findById(
      saleBillId,
      null,
      session ? { session } : undefined
    );
    if (!bill) throw saleNotFound();

    const restoredItemsForInventory = [];
    for (const reqLine of returnLines) {
      const billItem = bill.items[reqLine.itemIndex];
      if (!billItem) throw saleNotFound();
      const maxReturnable = billItem.quantity - (billItem.returnedQty || 0);
      if (reqLine.quantity <= 0 || reqLine.quantity > maxReturnable) {
        throw returnQtyExceeded(billItem.itemName, maxReturnable);
      }
      billItem.returnedQty = (billItem.returnedQty || 0) + reqLine.quantity;

      const unitAmountPaise = Math.round(billItem.lineTotalPaise / billItem.quantity);
      restoredItemsForInventory.push({
        stockSource: billItem.stockSource,
        unitBarcodeId: billItem.unitBarcodeId ? String(billItem.unitBarcodeId) : null,
        oldDataItemId: billItem.oldDataItemId ? String(billItem.oldDataItemId) : null,
        barcode: billItem.barcode || '',
        itemName: billItem.itemName,
        size: billItem.size || '',
        quantity: reqLine.quantity,
        unitAmountPaise,
        lineTotalPaise: unitAmountPaise * reqLine.quantity,
      });
    }

    await bill.save(session ? { session } : undefined);
    return { bill: toSaleDto(bill, true), restoredItems: restoredItemsForInventory };
  }

  async function findBySoldBarcode(unitBarcodeId) {
    const doc = await SaleModel.findOne({
      isDeleted: false,
      'items.unitBarcodeId': unitBarcodeId,
    });
    return doc ? toSaleDto(doc, true) : null;
  }

  async function listByCustomerId(customerId) {
    const docs = await SaleModel.find({ customerId, isDeleted: false }).sort({ billDate: -1 });
    return docs.map((d) => toSaleDto(d, false));
  }

  async function listRawForAnalytics({ startDate = '', endDate = '' } = {}) {
    const query = { isDeleted: false };
    if (startDate || endDate) {
      query.billDate = {};
      if (startDate) query.billDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.billDate.$lte = end;
      }
    }
    const docs = await SaleModel.find(query).sort({ billDate: -1, createdAt: -1 });
    return docs.map((d) => toSaleDto(d, true));
  }

  return {
    createSale,
    listSales,
    getSaleById,
    updateSale,
    recordReturnedQuantities,
    findBySoldBarcode,
    listByCustomerId,
    listRawForAnalytics,
  };
}

const salesService = createSalesService();
export default salesService;
