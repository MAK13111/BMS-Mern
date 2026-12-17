import {
  barcodeNotAvailable,
  barcodeNotFound,
  barcodeNotSold,
  barcodeOverlapConfirmationRequired,
  duplicateItem,
  insufficientOldDataStock,
  itemNotFound,
  oldDataImportValidationError,
} from './inventory.errors.js';
import { Counter, Item, OldDataItem, UnitBarcode } from './inventory.model.js';
import withTransaction from '../../shared/utils/transaction.js';

export function formatBarcode(seqNumber) {
  return `BC${String(seqNumber).padStart(6, '0')}`;
}

function toBarcodeDto(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id),
    barcode: plain.barcode,
    itemId: String(plain.itemId),
    itemName: plain.itemNameSnapshot,
    size: plain.sizeSnapshot,
    purchaseBillId: String(plain.purchaseBillId),
    buyRatePaise: plain.buyRatePaise,
    sellPricePaise: plain.sellPricePaise,
    status: plain.status,
  };
}

/**
 * Factory creating the inventory core service (FR-04, FR-05, FR-07, FR-08, FR-16 foundation).
 */
export function createInventoryService(
  ItemModel = Item,
  UnitBarcodeModel = UnitBarcode,
  CounterModel = Counter,
  OldDataModel = OldDataItem
) {
  /**
   * Atomically reserves `count` sequential integer values for a named counter.
   */
  async function reserveSequence(counterId, count = 1, session = null) {
    const options = { upsert: true, new: true, ...(session ? { session } : {}) };
    const updated = await CounterModel.findOneAndUpdate(
      { _id: counterId },
      { $inc: { seq: count }, $setOnInsert: { schemaVersion: 1 } },
      options
    );
    const endSeq = updated.seq;
    const startSeq = endSeq - count + 1;
    return { startSeq, endSeq };
  }

  /**
   * Records purchased stock items and generates one unique sequential barcode per physical unit.
   * sellPricePaise always preserves the intended retail price regardless of supplier discount.
   */
  async function recordPurchaseIntake({ purchaseBillId, lineItems, session = null }) {
    const totalUnits = lineItems.reduce((sum, item) => sum + item.quantity, 0);
    if (totalUnits <= 0) return [];

    const { startSeq } = await reserveSequence('unit_barcode', totalUnits, session);
    let nextSeq = startSeq;
    const barcodeDocsToInsert = [];

    for (const line of lineItems) {
      const nameNormalized = line.itemName.trim().toLowerCase();
      const size = line.size.trim();
      const existing = await ItemModel.findOne(
        {
          nameNormalized,
          size,
          departmentId: line.departmentId,
        },
        null,
        session ? { session } : undefined
      );

      let itemId;
      if (existing) {
        const oldStockValue = existing.remainingQty * existing.avgBuyRatePaise;
        const newStockValue = line.quantity * line.effectiveBuyRatePaise;
        const nextRemaining = existing.remainingQty + line.quantity;
        existing.purchasedQty += line.quantity;
        existing.remainingQty = nextRemaining;
        existing.avgBuyRatePaise =
          nextRemaining > 0 ? Math.round((oldStockValue + newStockValue) / nextRemaining) : 0;
        existing.intendedSellPricePaise = line.intendedSellPricePaise;
        existing.departmentNameSnapshot = line.departmentName;
        await existing.save(session ? { session } : undefined);
        itemId = existing._id;
      } else {
        const createdArr = await ItemModel.create(
          [
            {
              name: line.itemName.trim(),
              nameNormalized,
              size,
              departmentId: line.departmentId,
              departmentNameSnapshot: line.departmentName,
              purchasedQty: line.quantity,
              soldQty: 0,
              returnedToSupplierQty: 0,
              remainingQty: line.quantity,
              avgBuyRatePaise: line.effectiveBuyRatePaise,
              intendedSellPricePaise: line.intendedSellPricePaise,
              minStockThreshold: 0,
            },
          ],
          session ? { session } : undefined
        );
        const created = Array.isArray(createdArr) ? createdArr[0] : createdArr;
        itemId = created._id;
      }

      for (let i = 0; i < line.quantity; i += 1) {
        barcodeDocsToInsert.push({
          barcode: formatBarcode(nextSeq++),
          itemId,
          itemNameSnapshot: line.itemName.trim(),
          sizeSnapshot: size,
          purchaseBillId,
          buyRatePaise: line.effectiveBuyRatePaise,
          sellPricePaise: line.intendedSellPricePaise,
          status: 'AVAILABLE',
        });
      }
    }

    const inserted = await UnitBarcodeModel.insertMany(
      barcodeDocsToInsert,
      session ? { session } : undefined
    );
    return inserted.map(toBarcodeDto);
  }

  /**
   * Returns true if any unit barcode belonging to this purchase bill is no longer AVAILABLE.
   */
  async function hasNonAvailableUnits(purchaseBillId, session = null) {
    const count = await UnitBarcodeModel.countDocuments(
      { purchaseBillId, status: { $ne: 'AVAILABLE' } },
      session ? { session } : undefined
    );
    return count > 0;
  }

  /**
   * Marks all units of an eligible deleted purchase bill as DELETED and reverts item quantities.
   */
  async function markPurchaseDeleted(purchaseBillId, session = null) {
    const units = await UnitBarcodeModel.find(
      { purchaseBillId, status: 'AVAILABLE' },
      null,
      session ? { session } : undefined
    );

    const qtyByItem = new Map();
    for (const unit of units) {
      const key = String(unit.itemId);
      qtyByItem.set(key, (qtyByItem.get(key) || 0) + 1);
    }

    for (const [itemId, qty] of qtyByItem.entries()) {
      await ItemModel.findByIdAndUpdate(
        itemId,
        { $inc: { purchasedQty: -qty, remainingQty: -qty } },
        session ? { session } : undefined
      );
    }

    await UnitBarcodeModel.updateMany(
      { purchaseBillId, status: 'AVAILABLE' },
      { $set: { status: 'DELETED' } },
      session ? { session } : undefined
    );
  }

  async function getBarcodesByPurchaseBill(purchaseBillId) {
    const docs = await UnitBarcodeModel.find({ purchaseBillId }).sort({ barcode: 1 });
    return docs.map(toBarcodeDto);
  }

  async function lookupAvailableBarcode(barcode) {
    const normalized = String(barcode || '').trim().toUpperCase();
    const doc = await UnitBarcodeModel.findOne({ barcode: normalized });
    if (!doc) {
      throw barcodeNotFound(normalized);
    }
    if (doc.status !== 'AVAILABLE') {
      throw barcodeNotAvailable(normalized, doc.status);
    }
    return toBarcodeDto(doc);
  }

  async function markUnitsReturnedToSupplier({ unitBarcodeIds, purchaseReturnBillId, session = null }) {
    const units = await UnitBarcodeModel.find(
      { _id: { $in: unitBarcodeIds } },
      null,
      session ? { session } : undefined
    );

    for (const unit of units) {
      if (unit.status !== 'AVAILABLE') {
        throw barcodeNotAvailable(unit.barcode, unit.status);
      }
    }

    const qtyByItem = new Map();
    for (const unit of units) {
      const key = String(unit.itemId);
      qtyByItem.set(key, (qtyByItem.get(key) || 0) + 1);
    }

    for (const [itemId, qty] of qtyByItem.entries()) {
      await ItemModel.findByIdAndUpdate(
        itemId,
        { $inc: { returnedToSupplierQty: qty, remainingQty: -qty } },
        session ? { session } : undefined
      );
    }

    await UnitBarcodeModel.updateMany(
      { _id: { $in: unitBarcodeIds } },
      { $set: { status: 'RETURNED_TO_SUPPLIER', purchaseReturnBillId } },
      session ? { session } : undefined
    );

    return units.map(toBarcodeDto);
  }

  async function isDepartmentReferenced(departmentId) {
    const count = await ItemModel.countDocuments({ departmentId, remainingQty: { $gt: 0 } });
    return count > 0;
  }

  function toPosMatchFromUnit(doc) {
    const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    return {
      stockSource: 'NEW',
      unitBarcodeId: String(plain._id),
      oldDataItemId: null,
      barcode: plain.barcode,
      itemCode: '',
      itemId: String(plain.itemId),
      itemName: plain.itemNameSnapshot,
      size: plain.sizeSnapshot,
      costPricePaise: plain.buyRatePaise,
      mrpPaise: plain.sellPricePaise,
      availableQty: 1,
    };
  }

  function toPosMatchFromOldData(doc) {
    const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    return {
      stockSource: 'OLD_DATA',
      unitBarcodeId: null,
      oldDataItemId: String(plain._id),
      barcode: plain.barcode,
      itemCode: plain.itemCode,
      itemId: null,
      itemName: plain.itemName,
      size: plain.size || '',
      costPricePaise: plain.purchaseMrpPaise,
      mrpPaise: plain.saleMrpPaise,
      availableQty: plain.remainingQty,
    };
  }

  /**
   * POS item lookup across new unit barcodes and Old Data stock (FR-09).
   */
  async function lookupPosItems(rawQuery) {
    const q = String(rawQuery || '').trim();
    if (!q) return { mode: 'search', matches: [] };
    const upper = q.toUpperCase();

    // 1. Exact barcode check on new stock
    const exactUnit = await UnitBarcodeModel.findOne({ barcode: upper });
    if (exactUnit) {
      if (exactUnit.status !== 'AVAILABLE') {
        throw barcodeNotAvailable(upper, exactUnit.status);
      }
      return { mode: 'exact', matches: [toPosMatchFromUnit(exactUnit)] };
    }

    // 2. Exact barcode check on Old Data
    const exactOld = await OldDataModel.findOne({ barcode: upper });
    if (exactOld) {
      if (exactOld.remainingQty <= 0) {
        throw insufficientOldDataStock(exactOld.itemName, exactOld.remainingQty);
      }
      return { mode: 'exact', matches: [toPosMatchFromOldData(exactOld)] };
    }

    // 3. Exact itemCode check on Old Data (may return multiple sizes/prices -> disambiguation)
    const oldByCode = await OldDataModel.find({
      itemCode: new RegExp(`^${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      remainingQty: { $gt: 0 },
    }).limit(25);
    if (oldByCode.length > 0) {
      return {
        mode: oldByCode.length === 1 ? 'exact' : 'disambiguate',
        matches: oldByCode.map(toPosMatchFromOldData),
      };
    }

    // 4. Product name search across available new units and Old Data
    const nameRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [newUnits, oldUnits] = await Promise.all([
      UnitBarcodeModel.find({ status: 'AVAILABLE', itemNameSnapshot: nameRegex }).limit(25),
      OldDataModel.find({ remainingQty: { $gt: 0 }, itemName: nameRegex }).limit(25),
    ]);

    return {
      mode: 'search',
      matches: [...newUnits.map(toPosMatchFromUnit), ...oldUnits.map(toPosMatchFromOldData)],
    };
  }

  /**
   * Looks up a sold unit barcode (new stock) for Sales Return or Exchange (FR-13, FR-14).
   */
  async function lookupSoldBarcode(barcode) {
    const normalized = String(barcode || '').trim().toUpperCase();
    const unit = await UnitBarcodeModel.findOne({ barcode: normalized });
    if (!unit) throw barcodeNotFound(normalized);
    if (unit.status !== 'SOLD') {
      throw barcodeNotSold(normalized, unit.status);
    }
    return {
      stockSource: 'NEW',
      unitBarcodeId: String(unit._id),
      barcode: unit.barcode,
      itemId: String(unit.itemId),
      itemName: unit.itemNameSnapshot,
      size: unit.sizeSnapshot,
      saleBillId: unit.saleBillId ? String(unit.saleBillId) : null,
      exchangeBillId: unit.exchangeBillId ? String(unit.exchangeBillId) : null,
      costPricePaise: unit.buyRatePaise,
      mrpPaise: unit.sellPricePaise,
    };
  }

  /**
   * Marks sold stock items (NEW unit barcodes and OLD_DATA quantities) inside a transaction.
   */
  async function markStockSold({ items, saleBillId = null, exchangeBillId = null, session = null }) {
    const newUnitIds = [];
    const qtyByItem = new Map();

    for (const line of items) {
      if (line.stockSource === 'OLD_DATA') {
        const oldDoc = await OldDataModel.findById(
          line.oldDataItemId,
          null,
          session ? { session } : undefined
        );
        if (!oldDoc || oldDoc.remainingQty < line.quantity) {
          throw insufficientOldDataStock(line.itemName || 'Old Data item', oldDoc?.remainingQty || 0);
        }
        oldDoc.remainingQty -= line.quantity;
        oldDoc.soldQty += line.quantity;
        await oldDoc.save(session ? { session } : undefined);
      } else {
        const unit = await UnitBarcodeModel.findById(
          line.unitBarcodeId,
          null,
          session ? { session } : undefined
        );
        if (!unit) throw barcodeNotFound(line.barcode || line.unitBarcodeId);
        if (unit.status !== 'AVAILABLE') throw barcodeNotAvailable(unit.barcode, unit.status);
        newUnitIds.push(unit._id);
        const key = String(unit.itemId);
        qtyByItem.set(key, (qtyByItem.get(key) || 0) + 1);
      }
    }

    if (newUnitIds.length > 0) {
      await UnitBarcodeModel.updateMany(
        { _id: { $in: newUnitIds } },
        { $set: { status: 'SOLD', saleBillId, exchangeBillId } },
        session ? { session } : undefined
      );
      for (const [itemId, qty] of qtyByItem.entries()) {
        await ItemModel.findByIdAndUpdate(
          itemId,
          { $inc: { soldQty: qty, remainingQty: -qty } },
          session ? { session } : undefined
        );
      }
    }
  }

  /**
   * Restores sold units back to AVAILABLE (Sales Return or Exchange return side).
   */
  async function restoreStockUnits({ items, session = null }) {
    const newUnitIds = [];
    const qtyByItem = new Map();

    for (const line of items) {
      if (line.stockSource === 'OLD_DATA') {
        const oldDoc = await OldDataModel.findById(
          line.oldDataItemId,
          null,
          session ? { session } : undefined
        );
        if (oldDoc) {
          oldDoc.remainingQty += line.quantity;
          oldDoc.soldQty = Math.max(0, oldDoc.soldQty - line.quantity);
          oldDoc.returnCount += line.quantity;
          await oldDoc.save(session ? { session } : undefined);
        }
      } else if (line.unitBarcodeId) {
        const unit = await UnitBarcodeModel.findById(
          line.unitBarcodeId,
          null,
          session ? { session } : undefined
        );
        if (!unit) throw barcodeNotFound(line.barcode || line.unitBarcodeId);
        if (unit.status !== 'SOLD') throw barcodeNotSold(unit.barcode, unit.status);
        newUnitIds.push(unit._id);
        const key = String(unit.itemId);
        qtyByItem.set(key, (qtyByItem.get(key) || 0) + 1);
      }
    }

    if (newUnitIds.length > 0) {
      await UnitBarcodeModel.updateMany(
        { _id: { $in: newUnitIds } },
        { $set: { status: 'AVAILABLE', saleBillId: null, exchangeBillId: null } },
        session ? { session } : undefined
      );
      for (const [itemId, qty] of qtyByItem.entries()) {
        await ItemModel.findByIdAndUpdate(
          itemId,
          { $inc: { soldQty: -qty, remainingQty: qty } },
          session ? { session } : undefined
        );
      }
    }
  }

  /**
   * Lists catalog items (FR-16) with optional search and department filter.
   */
  async function listItems({ q = '', departmentId = '' } = {}, actor = null) {
    const query = {};
    if (departmentId) query.departmentId = departmentId;
    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { size: regex }, { departmentNameSnapshot: regex }];
    }
    const showCost =
      !actor || actor.role === 'Admin' || actor.permissions?.canViewCostPrice === true;
    const docs = await ItemModel.find(query).sort({ departmentNameSnapshot: 1, name: 1, size: 1 });
    return docs.map((d) => ({
      id: String(d._id),
      name: d.name,
      size: d.size,
      departmentId: String(d.departmentId),
      departmentName: d.departmentNameSnapshot,
      purchasedQty: d.purchasedQty,
      soldQty: d.soldQty,
      returnedToSupplierQty: d.returnedToSupplierQty,
      remainingQty: d.remainingQty,
      ...(showCost ? { avgBuyRatePaise: d.avgBuyRatePaise } : {}),
      intendedSellPricePaise: d.intendedSellPricePaise,
      minStockThreshold: d.minStockThreshold,
    }));
  }

  async function updateItemThreshold(id, minStockThreshold) {
    const doc = await ItemModel.findByIdAndUpdate(
      id,
      { $set: { minStockThreshold: Math.max(0, Math.floor(Number(minStockThreshold) || 0)) } },
      { new: true }
    );
    if (!doc) throw itemNotFound();
    return {
      id: String(doc._id),
      name: doc.name,
      minStockThreshold: doc.minStockThreshold,
    };
  }

  /**
   * Updates item catalog details (name, size, sale price, threshold) without losing stock history (FR-25).
   */
  async function updateItem(id, payload) {
    const doc = await ItemModel.findById(id);
    if (!doc) throw itemNotFound();

    const nextName = payload.name !== undefined ? payload.name.trim() : doc.name;
    const nextSize = payload.size !== undefined ? payload.size.trim() : doc.size;
    const nextSell =
      payload.intendedSellPricePaise !== undefined
        ? Math.max(0, Math.floor(Number(payload.intendedSellPricePaise)))
        : doc.intendedSellPricePaise;
    const nameNormalized = nextName.toLowerCase();

    if (nameNormalized !== doc.nameNormalized || nextSize !== doc.size) {
      const dup = await ItemModel.findOne({
        nameNormalized,
        size: nextSize,
        departmentId: doc.departmentId,
        _id: { $ne: doc._id },
      });
      if (dup) throw duplicateItem(nextName, nextSize);
    }

    const setFields = {
      name: nextName,
      nameNormalized,
      size: nextSize,
      intendedSellPricePaise: nextSell,
    };
    if (payload.minStockThreshold !== undefined) {
      setFields.minStockThreshold = Math.max(0, Math.floor(Number(payload.minStockThreshold) || 0));
    }

    const updated = await ItemModel.findByIdAndUpdate(id, { $set: setFields }, { new: true });
    if (!updated) throw itemNotFound();

    // Keep available POS unit snapshots aligned with catalog edits; historical SOLD rows keep sale-time snapshots.
    await UnitBarcodeModel.updateMany(
      { itemId: updated._id, status: 'AVAILABLE' },
      {
        $set: {
          itemNameSnapshot: nextName,
          sizeSnapshot: nextSize,
          sellPricePaise: nextSell,
        },
      }
    );

    return {
      id: String(updated._id),
      name: updated.name,
      size: updated.size,
      departmentId: String(updated.departmentId),
      departmentName: updated.departmentNameSnapshot,
      intendedSellPricePaise: updated.intendedSellPricePaise,
      minStockThreshold: updated.minStockThreshold,
    };
  }

  /**
   * Returns valuation summary + department breakdown + low stock alerts (FR-16, FR-18, FR-24).
   */
  async function getValuationSummary(actor = null) {
    const showCost =
      !actor || actor.role === 'Admin' || actor.permissions?.canViewCostPrice === true;
    const [items, oldItems] = await Promise.all([ItemModel.find({}), OldDataModel.find({})]);

    let totalQty = 0;
    let totalCostValuePaise = 0;
    let totalRetailValuePaise = 0;
    const deptMap = new Map();
    const lowStock = [];

    for (const item of items) {
      const qty = item.remainingQty || 0;
      const costVal = qty * (item.avgBuyRatePaise || 0);
      const retailVal = qty * (item.intendedSellPricePaise || 0);
      totalQty += qty;
      totalCostValuePaise += costVal;
      totalRetailValuePaise += retailVal;

      const deptName = item.departmentNameSnapshot || 'Uncategorized';
      const entry = deptMap.get(deptName) || {
        departmentName: deptName,
        quantity: 0,
        costValuePaise: 0,
      };
      entry.quantity += qty;
      entry.costValuePaise += costVal;
      deptMap.set(deptName, entry);

      // FR-24 / Rule: threshold 0 explicitly disables low-stock alerts for the item.
      const threshold = Math.max(0, Math.floor(Number(item.minStockThreshold) || 0));
      if (threshold > 0 && qty < threshold) {
        lowStock.push({
          id: String(item._id),
          name: item.name,
          meta: `${deptName} · Size ${item.size}`,
          remaining: qty,
          threshold,
        });
      }
    }

    for (const od of oldItems) {
      const qty = od.remainingQty || 0;
      const costVal = qty * (od.purchaseMrpPaise || 0);
      const retailVal = qty * (od.saleMrpPaise || 0);
      totalQty += qty;
      totalCostValuePaise += costVal;
      totalRetailValuePaise += retailVal;
    }

    const avgBuyRatePaise = totalQty > 0 ? Math.round(totalCostValuePaise / totalQty) : 0;

    return {
      totalSkus: items.length + oldItems.length,
      totalQty,
      ...(showCost ? { totalCostValuePaise, avgBuyRatePaise } : {}),
      totalRetailValuePaise,
      byDepartment: Array.from(deptMap.values()).map((dept) =>
        showCost
          ? dept
          : { departmentName: dept.departmentName, quantity: dept.quantity }
      ),
      lowStock: lowStock.slice(0, 10),
      items: items.map((d) => ({
        id: String(d._id),
        name: d.name,
        size: d.size,
        departmentName: d.departmentNameSnapshot,
        remainingQty: d.remainingQty,
        ...(showCost
          ? {
              avgBuyRatePaise: d.avgBuyRatePaise,
              stockValuePaise: (d.remainingQty || 0) * (d.avgBuyRatePaise || 0),
            }
          : {}),
        intendedSellPricePaise: d.intendedSellPricePaise,
      })),
    };
  }

  async function listOldDataItems({ q = '' } = {}, actor = null) {
    const query = {};
    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ itemCode: regex }, { barcode: regex }, { itemName: regex }];
    }
    const showCost =
      !actor || actor.role === 'Admin' || actor.permissions?.canViewCostPrice === true;
    const docs = await OldDataModel.find(query).sort({ itemName: 1 });
    return docs.map((d) => ({
      id: String(d._id),
      legacyUniqueId: d.legacyUniqueId,
      itemCode: d.itemCode,
      barcode: d.barcode,
      itemName: d.itemName,
      size: d.size,
      ...(showCost
        ? {
            purchaseMrpPaise: d.purchaseMrpPaise,
            stockValuePaise: (d.remainingQty || 0) * (d.purchaseMrpPaise || 0),
          }
        : {}),
      saleMrpPaise: d.saleMrpPaise,
      remainingQty: d.remainingQty,
      soldQty: d.soldQty,
      returnCount: d.returnCount,
    }));
  }

  async function getBarcodeCounter() {
    const doc = await CounterModel.findById('unit_barcode');
    const lastSeq = doc?.seq || 0;
    return {
      lastSeq,
      lastBarcode: formatBarcode(lastSeq),
      nextSeq: lastSeq + 1,
      nextBarcode: formatBarcode(lastSeq + 1),
    };
  }

  async function updateBarcodeCounter({ nextSeq, confirmOverlap = false, actorId = null }) {
    const parsed = Math.floor(Number(nextSeq));
    if (!Number.isFinite(parsed) || parsed < 1) {
      throw oldDataImportValidationError('Next sequence number must be at least 1.');
    }
    const current = await CounterModel.findById('unit_barcode');
    const currentSeq = current?.seq || 0;
    if (parsed <= currentSeq && !confirmOverlap) {
      throw barcodeOverlapConfirmationRequired(parsed, currentSeq);
    }
    const desiredStoredSeq = parsed - 1;
    await CounterModel.findOneAndUpdate(
      { _id: 'unit_barcode' },
      { $set: { seq: desiredStoredSeq, updatedBy: actorId }, $setOnInsert: { schemaVersion: 1 } },
      { upsert: true, new: true }
    );
    return getBarcodeCounter();
  }

  /**
   * Validates and atomically imports legacy Old Data rows (FR-22).
   * Rolls back all inserts if any row fails validation or conflicts with existing barcodes.
   */
  async function importOldDataRows({ rows = [], batchId = null }) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw oldDataImportValidationError('Provide at least one row to import.');
    }
    const rowErrors = [];
    const seenBarcodes = new Set();
    const seenLegacyIds = new Set();
    const cleanDocs = [];

    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i] || {};
      const rowNo = i + 1;
      const itemCode = String(r.itemCode || r.code || '').trim();
      const itemName = String(r.itemName || r.name || '').trim();
      const barcode = String(r.barcode || itemCode).trim();
      const legacyUniqueId = String(r.legacyUniqueId || `${itemCode}-${barcode}-${rowNo}`).trim();
      const qty = Number(r.remainingQty ?? r.qty ?? 0);
      const purchaseMrpPaise = Math.round(
        Number(r.purchaseMrpPaise ?? (Number(r.purchaseMrp ?? r.buy ?? 0) * 100))
      );
      const saleMrpPaise = Math.round(
        Number(r.saleMrpPaise ?? (Number(r.saleMrp ?? r.sale ?? 0) * 100))
      );

      const reasons = [];
      if (!itemCode) reasons.push('itemCode is required');
      if (!itemName) reasons.push('itemName is required');
      if (!barcode) reasons.push('barcode is required');
      if (!Number.isFinite(qty) || qty < 0) reasons.push('remainingQty must be >= 0');
      if (!Number.isFinite(purchaseMrpPaise) || purchaseMrpPaise < 0) {
        reasons.push('purchaseMrp must be >= 0');
      }
      if (!Number.isFinite(saleMrpPaise) || saleMrpPaise < 0) {
        reasons.push('saleMrp must be >= 0');
      }
      if (seenBarcodes.has(barcode)) reasons.push(`Duplicate barcode "${barcode}" in file`);
      if (seenLegacyIds.has(legacyUniqueId)) {
        reasons.push(`Duplicate legacyUniqueId "${legacyUniqueId}" in file`);
      }

      if (reasons.length > 0) {
        rowErrors.push({ rowNo, itemCode, barcode, reasons });
      } else {
        seenBarcodes.add(barcode);
        seenLegacyIds.add(legacyUniqueId);
        cleanDocs.push({
          legacyUniqueId,
          itemCode,
          barcode,
          itemName,
          size: String(r.size || '').trim(),
          purchaseMrpPaise,
          saleMrpPaise,
          remainingQty: Math.floor(qty),
          soldQty: 0,
          returnCount: 0,
          importBatchId: batchId || null,
          schemaVersion: 1,
        });
      }
    }

    if (rowErrors.length > 0) {
      throw oldDataImportValidationError(
        `${rowErrors.length} row(s) failed validation. Zero rows imported.`,
        rowErrors
      );
    }

    // Rule 11: validate against new-stock unit barcodes before replacing Old Data.
    const stockConflicts = await UnitBarcodeModel.find(
      { barcode: { $in: Array.from(seenBarcodes) } },
      { barcode: 1 }
    );
    if (stockConflicts.length > 0) {
      const conflictList = stockConflicts.map((d) => ({
        barcode: d.barcode,
        reasons: [`Barcode "${d.barcode}" already exists on new purchased stock`],
      }));
      throw oldDataImportValidationError(
        `${conflictList.length} barcode conflict(s) with new stock found. Existing Old Data unchanged.`,
        conflictList
      );
    }

    // Rule 11 / FR-22: atomic full replacement of Old Data; any error rolls back and leaves old rows intact.
    const inserted = await withTransaction(async (session) => {
      const opts = session ? { session } : undefined;
      await OldDataModel.deleteMany({}, opts);
      if (cleanDocs.length === 0) return [];
      return OldDataModel.insertMany(cleanDocs, opts);
    });
    return { importedCount: inserted.length };
  }

  async function listAvailableLabelsForBill(purchaseBillId = null) {
    const query = purchaseBillId
      ? { purchaseBillId, status: { $in: ['AVAILABLE', 'SOLD'] } }
      : { status: 'AVAILABLE' };
    const docs = await UnitBarcodeModel.find(query).sort({ createdAt: -1 }).limit(120);
    return docs.map(toBarcodeDto);
  }

  return {
    reserveSequence,
    recordPurchaseIntake,
    hasNonAvailableUnits,
    markPurchaseDeleted,
    getBarcodesByPurchaseBill,
    lookupAvailableBarcode,
    markUnitsReturnedToSupplier,
    isDepartmentReferenced,
    lookupPosItems,
    lookupSoldBarcode,
    markStockSold,
    restoreStockUnits,
    listItems,
    updateItemThreshold,
    updateItem,
    getValuationSummary,
    listOldDataItems,
    getBarcodeCounter,
    updateBarcodeCounter,
    importOldDataRows,
    listAvailableLabelsForBill,
  };
}

const inventoryService = createInventoryService();
export default inventoryService;
