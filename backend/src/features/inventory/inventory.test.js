import assert from 'node:assert/strict';
import test from 'node:test';
import { createInventoryService } from './inventory.service.js';

function createInMemoryInventoryModels() {
  let seq = 1;
  const counters = new Map();
  const items = [];
  const barcodes = [];

  const CounterModel = {
    async findOneAndUpdate({ _id }, { $inc }) {
      const prev = counters.get(_id) || { _id, seq: 0 };
      const next = { ...prev, seq: prev.seq + ($inc?.seq || 0) };
      counters.set(_id, next);
      return next;
    },
  };

  const wrapItem = (raw) => ({
    ...raw,
    async save() {
      const idx = items.findIndex((i) => String(i._id) === String(this._id));
      if (idx >= 0) items[idx] = { ...this };
      return this;
    },
  });

  const ItemModel = {
    async findOne(query) {
      const found = items.find(
        (i) =>
          i.nameNormalized === query.nameNormalized &&
          i.size === query.size &&
          String(i.departmentId) === String(query.departmentId)
      );
      return found ? wrapItem(found) : null;
    },
    async create(docs) {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const doc = { _id: String(seq++).padStart(24, '0'), ...d };
        items.push(doc);
        return wrapItem(doc);
      });
      return Array.isArray(docs) ? created : created[0];
    },
    async findByIdAndUpdate(id, { $inc }) {
      const found = items.find((i) => String(i._id) === String(id));
      if (found && $inc) {
        for (const [k, v] of Object.entries($inc)) {
          found[k] = (found[k] || 0) + v;
        }
      }
      return found ? wrapItem(found) : null;
    },
    async countDocuments(query) {
      return items.filter((i) => {
        if (query.departmentId && String(i.departmentId) !== String(query.departmentId)) {
          return false;
        }
        if (query.remainingQty?.$gt !== undefined && !(i.remainingQty > query.remainingQty.$gt)) {
          return false;
        }
        return true;
      }).length;
    },
  };

  const UnitBarcodeModel = {
    async insertMany(docs) {
      const inserted = docs.map((d) => {
        const doc = {
          _id: String(seq++).padStart(24, '0'),
          ...d,
          toObject() {
            return { ...this };
          },
        };
        barcodes.push(doc);
        return doc;
      });
      return inserted;
    },
    async countDocuments(query) {
      return barcodes.filter((b) => {
        if (query.purchaseBillId && String(b.purchaseBillId) !== String(query.purchaseBillId)) {
          return false;
        }
        if (query.status?.$ne && b.status === query.status.$ne) return false;
        return true;
      }).length;
    },
    find(query) {
      const filtered = barcodes.filter((b) => {
        if (query.purchaseBillId && String(b.purchaseBillId) !== String(query.purchaseBillId)) {
          return false;
        }
        if (query.status && b.status !== query.status) return false;
        if (query._id?.$in && !query._id.$in.map(String).includes(String(b._id))) return false;
        return true;
      });
      const result = Promise.resolve(filtered);
      result.sort = () => Promise.resolve([...filtered].sort((a, b) => a.barcode.localeCompare(b.barcode)));
      return result;
    },
    async findOne({ barcode }) {
      return barcodes.find((b) => b.barcode === barcode) || null;
    },
    async updateMany(query, { $set }) {
      for (const b of barcodes) {
        const matchBill = !query.purchaseBillId || String(b.purchaseBillId) === String(query.purchaseBillId);
        const matchStatus = !query.status || b.status === query.status;
        const matchIds = !query._id?.$in || query._id.$in.map(String).includes(String(b._id));
        if (matchBill && matchStatus && matchIds) {
          Object.assign(b, $set);
        }
      }
    },
  };

  return { ItemModel, UnitBarcodeModel, CounterModel, items, barcodes };
}

test('inventory generates unique sequential unit barcodes and blocks non-available units (FR-05, FR-07, FR-08)', async () => {
  const { ItemModel, UnitBarcodeModel, CounterModel, items, barcodes } =
    createInMemoryInventoryModels();
  const service = createInventoryService(ItemModel, UnitBarcodeModel, CounterModel);

  const generated = await service.recordPurchaseIntake({
    purchaseBillId: '000000000000000000000099',
    lineItems: [
      {
        itemName: 'Linen Shirt',
        size: 'M',
        departmentId: '000000000000000000000010',
        departmentName: 'Shirts',
        quantity: 3,
        effectiveBuyRatePaise: 45000,
        intendedSellPricePaise: 99900,
      },
    ],
  });

  assert.equal(generated.length, 3);
  assert.deepEqual(
    generated.map((g) => g.barcode),
    ['BC000001', 'BC000002', 'BC000003']
  );
  assert.equal(generated[0].sellPricePaise, 99900);
  assert.equal(items[0].remainingQty, 3);

  // Lookup available barcode works
  const found = await service.lookupAvailableBarcode('bc000002');
  assert.equal(found.barcode, 'BC000002');

  // Return one unit to supplier
  await service.markUnitsReturnedToSupplier({
    unitBarcodeIds: [found.id],
    purchaseReturnBillId: '000000000000000000000088',
  });
  assert.equal(items[0].remainingQty, 2);
  assert.equal(items[0].returnedToSupplierQty, 1);

  // Returning same barcode again fails
  await assert.rejects(
    () => service.lookupAvailableBarcode('BC000002'),
    (err) => err.code === 'BARCODE_NOT_AVAILABLE'
  );

  // Purchase bill now has non-available unit (cannot be deleted per FR-07)
  assert.equal(await service.hasNonAvailableUnits('000000000000000000000099'), true);
  assert.equal(barcodes.filter((b) => b.status === 'AVAILABLE').length, 2);
});
