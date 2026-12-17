import runInTransaction from '../../shared/utils/transaction.js';
import { inventoryService as defaultInventoryService } from '../inventory/index.js';
import { partiesService as defaultPartiesService } from '../parties/index.js';
import {
  invalidPurchasePayment,
  purchaseDeleteBlocked,
  purchaseNotFound,
  referencedDepartmentMissing,
  referencedPartyMissing,
} from './purchases.errors.js';
import { emitPurchaseCreated, emitPurchaseDeleted } from './purchases.events.js';
import PurchaseBill from './purchases.model.js';

function pctToBps(pct = 0) {
  return Math.round(Number(pct || 0) * 100);
}

function toPurchaseDto(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const remainingPaise =
    plain.paymentType === 'Cash'
      ? 0
      : Math.max(0, plain.netPayablePaise - (plain.upfrontPaidPaise || 0));

  return {
    id: String(plain._id),
    billNumber: plain.billNumber,
    billDate: plain.billDate,
    invoiceNumber: plain.invoiceNumber || '',
    paymentType: plain.paymentType,
    partyId: String(plain.partyId),
    partySnapshot: plain.partySnapshot,
    items: plain.items.map((item) => ({
      ...item,
      departmentId: String(item.departmentId),
    })),
    cgstBps: plain.cgstBps,
    sgstBps: plain.sgstBps,
    igstBps: plain.igstBps,
    supplierDiscountBps: plain.supplierDiscountBps,
    subtotalPaise: plain.subtotalPaise,
    discountAmountPaise: plain.discountAmountPaise,
    taxAmountPaise: plain.taxAmountPaise,
    netPayablePaise: plain.netPayablePaise,
    upfrontPaidPaise: plain.upfrontPaidPaise,
    remainingPaise,
    dueDate: plain.dueDate || null,
    isDeleted: Boolean(plain.isDeleted),
    deletedAt: plain.deletedAt || null,
    createdBy: String(plain.createdBy),
    createdAt: plain.createdAt || null,
  };
}

/**
 * Factory creating the purchases service (FR-04, FR-05, FR-06, FR-07).
 */
export function createPurchasesService(
  PurchaseModel = PurchaseBill,
  inventorySvc = defaultInventoryService,
  partiesSvc = defaultPartiesService,
  txRunner = runInTransaction
) {
  async function createPurchase(payload, actor) {
    const party = await partiesSvc.getPartyById(payload.partyId);
    if (!party) {
      throw referencedPartyMissing();
    }

    const deptCache = new Map();
    for (const item of payload.items) {
      if (!deptCache.has(item.departmentId)) {
        const dept = await partiesSvc.getDepartmentById(item.departmentId);
        if (!dept) {
          throw referencedDepartmentMissing(item.departmentId);
        }
        deptCache.set(item.departmentId, dept);
      }
    }

    const cgstBps = pctToBps(payload.cgstPct);
    const sgstBps = pctToBps(payload.sgstPct);
    const igstBps = pctToBps(payload.igstPct);
    const supplierDiscountBps = pctToBps(payload.supplierDiscountPct);

    let subtotalPaise = 0;
    const resolvedItems = payload.items.map((item) => {
      const dept = deptCache.get(item.departmentId);
      const lineCostPaise = item.quantity * item.buyRatePaise;
      subtotalPaise += lineCostPaise;

      // Business Rule 6: supplier discount reduces purchase cost only, never retail sell price.
      const effectiveBuyRatePaise = Math.round(
        (item.buyRatePaise * (10000 - supplierDiscountBps)) / 10000
      );
      const marginBps =
        effectiveBuyRatePaise > 0
          ? Math.max(
              0,
              Math.round(
                ((item.intendedSellPricePaise - effectiveBuyRatePaise) * 10000) /
                  effectiveBuyRatePaise
              )
            )
          : 0;

      return {
        itemName: item.itemName.trim(),
        departmentId: item.departmentId,
        departmentName: dept.name,
        size: item.size.trim(),
        quantity: item.quantity,
        buyRatePaise: item.buyRatePaise,
        effectiveBuyRatePaise,
        marginBps,
        intendedSellPricePaise: item.intendedSellPricePaise,
        lineCostPaise,
      };
    });

    const discountAmountPaise = Math.round((subtotalPaise * supplierDiscountBps) / 10000);
    const taxablePaise = Math.max(0, subtotalPaise - discountAmountPaise);
    const totalTaxBps = cgstBps + sgstBps + igstBps;
    const taxAmountPaise = Math.round((taxablePaise * totalTaxBps) / 10000);
    const netPayablePaise = taxablePaise + taxAmountPaise;

    // Business Rule 4: Full upfront payment on Credit auto-converts to Cash.
    let paymentType = payload.paymentType;
    let upfrontPaidPaise =
      paymentType === 'Cash' ? netPayablePaise : payload.upfrontPaidPaise || 0;
    let convertedToCash = false;

    if (paymentType === 'Credited') {
      if (upfrontPaidPaise > netPayablePaise) {
        throw invalidPurchasePayment('Upfront paid amount cannot exceed Net Payable');
      }
      if (upfrontPaidPaise === netPayablePaise) {
        paymentType = 'Cash';
        convertedToCash = true;
      }
    }

    const { bill, barcodes } = await txRunner(async (session) => {
      const { startSeq } = await inventorySvc.reserveSequence('purchase_bill', 1, session);
      const billNumber = `PB-${String(startSeq).padStart(4, '0')}`;

      const createdArr = await PurchaseModel.create(
        [
          {
            billNumber,
            billDate: payload.billDate,
            invoiceNumber: payload.invoiceNumber || '',
            paymentType,
            partyId: party.id,
            partySnapshot: {
              name: party.name,
              phone: party.phone,
              address: party.address,
              gstNumber: party.gstNumber,
            },
            items: resolvedItems,
            cgstBps,
            sgstBps,
            igstBps,
            supplierDiscountBps,
            subtotalPaise,
            discountAmountPaise,
            taxAmountPaise,
            netPayablePaise,
            upfrontPaidPaise,
            dueDate: paymentType === 'Credited' ? payload.dueDate || null : null,
            createdBy: actor.id,
          },
        ],
        session ? { session } : undefined
      );
      const created = Array.isArray(createdArr) ? createdArr[0] : createdArr;

      const generatedBarcodes = await inventorySvc.recordPurchaseIntake({
        purchaseBillId: created._id,
        lineItems: resolvedItems,
        session,
      });

      return { bill: toPurchaseDto(created), barcodes: generatedBarcodes };
    });

    emitPurchaseCreated(bill, actor);
    return { bill, barcodes, convertedToCash };
  }

  async function listPurchases({
    paymentType,
    partyId,
    deleted = false,
    search = '',
    startDate = '',
    endDate = '',
    page = 1,
    limit = 25,
  } = {}) {
    const query = { isDeleted: Boolean(deleted) };
    if (paymentType) query.paymentType = paymentType;
    if (partyId) query.partyId = partyId;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { billNumber: regex },
        { invoiceNumber: regex },
        { 'partySnapshot.name': regex },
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
      PurchaseModel.find(query).sort({ billDate: -1, createdAt: -1 }).skip(skip).limit(limit),
      PurchaseModel.countDocuments(query),
    ]);

    return {
      items: docs.map(toPurchaseDto),
      pagination: { page, limit, total },
    };
  }

  async function getPurchaseById(id) {
    const doc = await PurchaseModel.findById(id);
    if (!doc) throw purchaseNotFound();
    return toPurchaseDto(doc);
  }

  async function getPurchaseBarcodes(id) {
    const doc = await PurchaseModel.findById(id);
    if (!doc) throw purchaseNotFound();
    return {
      bill: toPurchaseDto(doc),
      barcodes: await inventorySvc.getBarcodesByPurchaseBill(doc._id),
    };
  }

  /**
   * Deletes an eligible purchase bill (Admin only) if zero units have been sold/returned (FR-07).
   */
  async function deletePurchase(id, actor) {
    const target = await PurchaseModel.findOne({ _id: id, isDeleted: false });
    if (!target) throw purchaseNotFound();

    const blocked = await inventorySvc.hasNonAvailableUnits(target._id);
    if (blocked) {
      throw purchaseDeleteBlocked(target.billNumber);
    }

    const deletedBill = await txRunner(async (session) => {
      const stillBlocked = await inventorySvc.hasNonAvailableUnits(target._id, session);
      if (stillBlocked) {
        throw purchaseDeleteBlocked(target.billNumber);
      }

      await inventorySvc.markPurchaseDeleted(target._id, session);
      target.isDeleted = true;
      target.deletedAt = new Date();
      target.deletedBy = actor.id;
      await target.save(session ? { session } : undefined);
      return toPurchaseDto(target);
    });

    emitPurchaseDeleted(deletedBill, actor);
    return deletedBill;
  }

  async function isPartyReferenced(partyId) {
    const count = await PurchaseModel.countDocuments({ partyId, isDeleted: false });
    return count > 0;
  }

  async function listRawForAnalytics({ startDate = '', endDate = '', includeDeleted = false } = {}) {
    const query = includeDeleted ? {} : { isDeleted: false };
    if (startDate || endDate) {
      query.billDate = {};
      if (startDate) query.billDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        if (endDate.length <= 10) end.setUTCHours(23, 59, 59, 999);
        query.billDate.$lte = end;
      }
    }
    const docs = await PurchaseModel.find(query).sort({ billDate: -1, createdAt: -1 });
    return docs.map(toPurchaseDto);
  }

  return {
    createPurchase,
    listPurchases,
    getPurchaseById,
    getPurchaseBarcodes,
    deletePurchase,
    isPartyReferenced,
    listRawForAnalytics,
  };
}

const purchasesService = createPurchasesService();
export default purchasesService;
