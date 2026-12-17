import eventBus from '../../core/eventBus.js';
import ShopSettings from './settings.model.js';

function toSettingsDto(doc) {
  const p = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    shopName: p.shopName,
    tagline: p.tagline || '',
    phone: p.phone || '',
    address: p.address || '',
    gstNumber: p.gstNumber || '',
    receiptFooterNote: p.receiptFooterNote || '',
    printer: {
      connectionMethod: p.printer?.connectionMethod || 'usb',
      paperWidthMm: p.printer?.paperWidthMm === 58 ? 58 : 80,
      autoCut: p.printer?.autoCut ?? true,
      autoPrintOnSaleSave: p.printer?.autoPrintOnSaleSave ?? true,
    },
  };
}

export function createSettingsService(SettingsModel = ShopSettings) {
  let barcodeProvider = {
    getCounter: async () => ({ lastSeq: 0, lastBarcode: 'BC000000', nextSeq: 1, nextBarcode: 'BC000001' }),
    updateCounter: async () => ({ lastSeq: 0, lastBarcode: 'BC000000', nextSeq: 1, nextBarcode: 'BC000001' }),
  };

  function registerBarcodeProvider(next) {
    barcodeProvider = { ...barcodeProvider, ...next };
  }

  async function getSettings() {
    const doc = await SettingsModel.findOneAndUpdate(
      { _id: 'default' },
      { $setOnInsert: { _id: 'default', schemaVersion: 1 } },
      { upsert: true, new: true }
    );
    return toSettingsDto(doc);
  }

  async function updateShopInfo(payload, actor) {
    const doc = await SettingsModel.findOneAndUpdate(
      { _id: 'default' },
      {
        $set: {
          shopName: payload.shopName.trim(),
          tagline: payload.tagline || '',
          phone: payload.phone || '',
          address: payload.address || '',
          gstNumber: payload.gstNumber || '',
          receiptFooterNote: payload.receiptFooterNote || '',
        },
        $setOnInsert: { _id: 'default', schemaVersion: 1 },
      },
      { upsert: true, new: true }
    );
    eventBus.emitSafe('audit:record', {
      actorUserId: actor?.id,
      actorUsernameSnapshot: actor?.username || 'System',
      actionCategory: 'SETTINGS_UPDATE',
      targetEntity: 'ShopSettings',
      targetId: 'default',
      summary: `Updated shop profile "${doc.shopName}"`,
    });
    return toSettingsDto(doc);
  }

  async function updatePrinter(payload, actor) {
    const doc = await SettingsModel.findOneAndUpdate(
      { _id: 'default' },
      {
        $set: { printer: payload },
        $setOnInsert: { _id: 'default', schemaVersion: 1 },
      },
      { upsert: true, new: true }
    );
    eventBus.emitSafe('audit:record', {
      actorUserId: actor?.id,
      actorUsernameSnapshot: actor?.username || 'System',
      actionCategory: 'SETTINGS_UPDATE',
      targetEntity: 'ShopSettings',
      targetId: 'default',
      summary: `Updated printer settings (${payload.paperWidthMm}mm, ${payload.connectionMethod})`,
    });
    return toSettingsDto(doc);
  }

  async function getBarcodeCounter() {
    return barcodeProvider.getCounter();
  }

  async function updateBarcodeCounter(payload, actor) {
    const updated = await barcodeProvider.updateCounter({
      nextSeq: payload.nextSeq,
      confirmOverlap: payload.confirmOverlap,
      actorId: actor?.id || null,
    });
    eventBus.emitSafe('audit:record', {
      actorUserId: actor?.id,
      actorUsernameSnapshot: actor?.username || 'System',
      actionCategory: 'BARCODE_COUNTER_UPDATE',
      targetEntity: 'Counter',
      targetId: 'unit_barcode',
      summary: `Set next barcode sequence to ${updated.nextBarcode}`,
    });
    return updated;
  }

  return {
    registerBarcodeProvider,
    getSettings,
    updateShopInfo,
    updatePrinter,
    getBarcodeCounter,
    updateBarcodeCounter,
  };
}

const settingsService = createSettingsService();
export default settingsService;
