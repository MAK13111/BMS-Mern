import runInTransaction from '../../shared/utils/transaction.js';
import { customersService as defaultCustomersService } from '../customers/index.js';
import { inventoryService as defaultInventoryService } from '../inventory/index.js';
import { duplicateExchangeBarcode, exchangeDiscountInvalid } from './exchanges.errors.js';
import { emitExchangeCreated } from './exchanges.events.js';
import ExchangeBill from './exchanges.model.js';

function toExchangeDto(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    exchangeNumber: plain.exchangeNumber,
    exchangeDate: plain.exchangeDate,
    customerId: plain.customerId ? String(plain.customerId) : null,
    customerSnapshot: plain.customerSnapshot,
    returnedItems: plain.returnedItems,
    newItems: plain.newItems,
    returnedTotalPaise: plain.returnedTotalPaise,
    newSubtotalPaise: plain.newSubtotalPaise,
    discountPaise: plain.discountPaise,
    netDifferencePaise: plain.netDifferencePaise,
    note: plain.note || '',
    createdBy: String(plain.createdBy),
    createdAt: plain.createdAt || null,
  };
}

/**
 * Factory creating the exchanges ("Replace") service (FR-13).
 */
export function createExchangesService(
  ExchangeModel = ExchangeBill,
  inventorySvc = defaultInventoryService,
  customersSvc = defaultCustomersService,
  txRunner = runInTransaction
) {
  async function createExchange(payload, actor) {
    const seenReturned = new Set();
    const returnedUnits = [];
    for (const rawBc of payload.returnedBarcodes) {
      const code = rawBc.trim().toUpperCase();
      if (seenReturned.has(code)) throw duplicateExchangeBarcode(code);
      seenReturned.add(code);
      returnedUnits.push(await inventorySvc.lookupSoldBarcode(code));
    }

    const returnedItems = returnedUnits.map((unit) => ({
      stockSource: 'NEW',
      unitBarcodeId: unit.unitBarcodeId,
      barcode: unit.barcode,
      itemName: unit.itemName,
      size: unit.size || '',
      quantity: 1,
      unitPricePaise: unit.mrpPaise,
      lineTotalPaise: unit.mrpPaise,
    }));

    const newItems = payload.newItems.map((item) => {
      const qty = item.stockSource === 'NEW' ? 1 : item.quantity;
      return {
        stockSource: item.stockSource,
        unitBarcodeId: item.unitBarcodeId || null,
        oldDataItemId: item.oldDataItemId || null,
        barcode: item.barcode || '',
        itemName: item.itemName,
        size: item.size || '',
        quantity: qty,
        unitPricePaise: item.mrpPaise,
        lineTotalPaise: qty * item.mrpPaise,
      };
    });

    const returnedTotalPaise = returnedItems.reduce((sum, i) => sum + i.lineTotalPaise, 0);
    const newSubtotalPaise = newItems.reduce((sum, i) => sum + i.lineTotalPaise, 0);
    const discountPaise = payload.discountPaise || 0;
    if (discountPaise > newSubtotalPaise) {
      throw exchangeDiscountInvalid();
    }
    const netDifferencePaise = newSubtotalPaise - discountPaise - returnedTotalPaise;

    const exchangeBill = await txRunner(async (session) => {
      const { startSeq } = await inventorySvc.reserveSequence('exchange_bill', 1, session);
      const exchangeNumber = `EX-${String(startSeq).padStart(4, '0')}`;

      const customer = await customersSvc.findOrCreateForTransaction({
        name: payload.customerName,
        phone: payload.customerPhone,
        session,
      });

      const createdArr = await ExchangeModel.create(
        [
          {
            exchangeNumber,
            exchangeDate: payload.exchangeDate,
            customerId: customer?.id || null,
            customerSnapshot: {
              name: payload.customerName?.trim() || customer?.name || 'Walk-in Customer',
              phone: payload.customerPhone?.trim() || customer?.phone || '',
            },
            returnedItems,
            newItems,
            returnedTotalPaise,
            newSubtotalPaise,
            discountPaise,
            netDifferencePaise,
            note: payload.note || '',
            createdBy: actor.id,
          },
        ],
        session ? { session } : undefined
      );
      const created = Array.isArray(createdArr) ? createdArr[0] : createdArr;

      await inventorySvc.restoreStockUnits({ items: returnedItems, session });
      await inventorySvc.markStockSold({ items: newItems, exchangeBillId: created._id, session });

      return toExchangeDto(created);
    });

    emitExchangeCreated(exchangeBill, actor);
    return exchangeBill;
  }

  async function listExchanges({ search = '', startDate = '', endDate = '', page = 1, limit = 25 } = {}) {
    const query = {};
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { exchangeNumber: regex },
        { 'customerSnapshot.name': regex },
        { note: regex },
      ];
    }
    if (startDate || endDate) {
      query.exchangeDate = {};
      if (startDate) query.exchangeDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.exchangeDate.$lte = end;
      }
    }

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      ExchangeModel.find(query).sort({ exchangeDate: -1, createdAt: -1 }).skip(skip).limit(limit),
      ExchangeModel.countDocuments(query),
    ]);

    return { items: docs.map(toExchangeDto), pagination: { page, limit, total } };
  }

  async function listByCustomerId(customerId) {
    const docs = await ExchangeModel.find({ customerId }).sort({ exchangeDate: -1 });
    return docs.map(toExchangeDto);
  }

  async function listRawForAnalytics({ startDate = '', endDate = '' } = {}) {
    const query = {};
    if (startDate || endDate) {
      query.exchangeDate = {};
      if (startDate) query.exchangeDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.exchangeDate.$lte = end;
      }
    }
    const docs = await ExchangeModel.find(query).sort({ exchangeDate: -1, createdAt: -1 });
    return docs.map(toExchangeDto);
  }

  return {
    createExchange,
    listExchanges,
    listByCustomerId,
    listRawForAnalytics,
  };
}

const exchangesService = createExchangesService();
export default exchangesService;
