import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSettingsService } from './settings.service.js';

describe('settings service', () => {
  it('reads and updates shop info and printer settings (FR-21)', async () => {
    const stored = {
      _id: 'default',
      shopName: 'Vastraa',
      tagline: 'Style',
      phone: '999',
      address: 'Indore',
      gstNumber: '23ABC',
      receiptFooterNote: 'Thanks',
      printer: { connectionMethod: 'usb', paperWidthMm: 80, autoCut: true, autoPrintOnSaleSave: true },
    };
    const ModelMock = {
      findOneAndUpdate: async (_filter, update) => {
        if (update.$set) Object.assign(stored, update.$set);
        return stored;
      },
    };
    const svc = createSettingsService(ModelMock);
    const updated = await svc.updateShopInfo({ shopName: 'Vastraa Flagship', gstNumber: '23XYZ' }, { id: 'u1', username: 'owner' });
    assert.equal(updated.shopName, 'Vastraa Flagship');
    assert.equal(updated.gstNumber, '23XYZ');
  });
});
