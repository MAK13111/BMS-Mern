import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/index.js';
import { partiesApi } from '../parties/index.js';
import purchasesApi from './api/purchasesApi.js';
import { NewPurchasePage, PurchaseBillsPage } from './index.js';
import { encodeCode128B } from './utils/barcodeSvg.js';

vi.mock('./api/purchasesApi.js', () => ({
  default: {
    list: vi.fn(),
    getById: vi.fn(),
    getBarcodes: vi.fn(),
    create: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../parties/index.js', () => ({
  partiesApi: {
    listParties: vi.fn(),
    listDepartments: vi.fn(),
    createParty: vi.fn(),
  },
}));

async function chooseOption(user, triggerName, optionName) {
  await user.click(screen.getByRole('combobox', { name: triggerName }));
  await user.click(await screen.findByRole('option', { name: optionName }));
}

async function fillItemBasics(user, itemName = 'Cotton Shirt', buyRate = '500', sellPrice = '899') {
  await user.type(screen.getByLabelText('Item Name'), itemName);
  await chooseOption(user, 'Department for item 1', 'Shirts');
  await user.type(screen.getByLabelText('Buy Rate'), buyRate);
  await user.type(screen.getByLabelText('Sell Price (MRP)'), sellPrice);
}

describe('purchases feature', () => {
  beforeAll(() => {
    if (!Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (!Element.prototype.setPointerCapture) {
      Element.prototype.setPointerCapture = () => {};
    }
    if (!Element.prototype.releasePointerCapture) {
      Element.prototype.releasePointerCapture = () => {};
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    partiesApi.listParties.mockResolvedValue({
      data: [{ id: 'p1', name: 'Apex Textiles' }],
    });
    partiesApi.listDepartments.mockResolvedValue({
      data: [{ id: 'd1', name: 'Shirts' }],
    });
  });

  it('encodes Code-128B barcode bars deterministically', () => {
    const encoded = encodeCode128B('BC000001');
    expect(encoded.bars.length).toBeGreaterThan(10);
    expect(encoded.totalWidth).toBeGreaterThan(50);
  });

  it('hides Delete button on PurchaseBillsPage for Staff and shows it for Admin', async () => {
    purchasesApi.list.mockResolvedValue({
      data: {
        items: [
          {
            id: 'pb1',
            billNumber: 'PB-0001',
            billDate: '2026-12-15T00:00:00.000Z',
            partySnapshot: { name: 'Apex Textiles' },
            paymentType: 'Cash',
            netPayablePaise: 94500,
            items: [],
          },
        ],
        pagination: { page: 1, limit: 25, total: 1 },
      },
    });

    const { rerender } = render(
      <ToastProvider>
        <PurchaseBillsPage isAdmin={false} />
      </ToastProvider>
    );

    expect(await screen.findByText('PB-0001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

    rerender(
      <ToastProvider>
        <PurchaseBillsPage isAdmin />
      </ToastProvider>
    );
    expect(await screen.findByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('flattens each item sizes and quantities into one payload line per size', async () => {
    const user = userEvent.setup();
    purchasesApi.create.mockResolvedValue({
      data: {
        bill: { billNumber: 'PB-0007' },
        barcodes: [{ id: 'b1', barcode: 'BC000001' }],
        convertedToCash: false,
      },
    });

    render(
      <ToastProvider>
        <NewPurchasePage />
      </ToastProvider>
    );

    await screen.findByText('Select supplier party');
    await chooseOption(user, 'Party (Supplier)', 'Apex Textiles');
    await fillItemBasics(user);

    await user.type(screen.getByLabelText('Size for item 1, row 1'), '12');
    const firstQty = screen.getByLabelText('Quantity for item 1, row 1');
    await user.clear(firstQty);
    await user.type(firstQty, '20');

    await user.click(screen.getByRole('button', { name: 'Add Size / Qty' }));
    await user.type(screen.getByLabelText('Size for item 1, row 2'), '32');
    const secondQty = screen.getByLabelText('Quantity for item 1, row 2');
    await user.clear(secondQty);
    await user.type(secondQty, '10');

    expect(screen.getAllByText(/30 units/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('₹15,000.00').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Save & Generate Barcodes' }));

    await waitFor(() => expect(purchasesApi.create).toHaveBeenCalledTimes(1));
    const payload = purchasesApi.create.mock.calls[0][0];
    expect(payload.partyId).toBe('p1');
    expect(payload.paymentType).toBe('Cash');
    expect(payload.items).toEqual([
      {
        itemName: 'Cotton Shirt',
        departmentId: 'd1',
        size: '12',
        quantity: 20,
        buyRatePaise: 50000,
        intendedSellPricePaise: 89900,
      },
      {
        itemName: 'Cotton Shirt',
        departmentId: 'd1',
        size: '32',
        quantity: 10,
        buyRatePaise: 50000,
        intendedSellPricePaise: 89900,
      },
    ]);
  });

  it('validates duplicate sizes and supports adding/removing items and size rows', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <NewPurchasePage />
      </ToastProvider>
    );

    await screen.findByText('Select supplier party');
    await user.click(screen.getByRole('button', { name: 'Save & Generate Barcodes' }));
    const partyAlerts = await screen.findAllByRole('alert');
    expect(
      partyAlerts.some((el) => el.textContent.includes('Select a supplier Party before saving.'))
    ).toBe(true);

    await chooseOption(user, 'Party (Supplier)', 'Apex Textiles');
    await fillItemBasics(user);

    await user.type(screen.getByLabelText('Size for item 1, row 1'), '12');
    await user.click(screen.getByRole('button', { name: 'Add Size / Qty' }));
    await user.type(screen.getByLabelText('Size for item 1, row 2'), '12');

    await user.click(screen.getByRole('button', { name: 'Save & Generate Barcodes' }));
    const duplicateAlerts = await screen.findAllByRole('alert');
    expect(
      duplicateAlerts.some((el) =>
        el.textContent.includes('Size "12" is listed more than once on item 1.')
      )
    ).toBe(true);
    expect(purchasesApi.create).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Size for item 1, row 2'));
    await user.type(screen.getByLabelText('Size for item 1, row 2'), '32');
    await user.click(screen.getByRole('button', { name: 'Remove size row 2 from item 1' }));
    expect(screen.queryByLabelText('Size for item 1, row 2')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add Item' }));
    expect(screen.getAllByLabelText('Item Name')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Remove item 2' }));
    expect(screen.getAllByLabelText('Item Name')).toHaveLength(1);
  });
});
