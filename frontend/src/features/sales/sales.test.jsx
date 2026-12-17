import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/index.js';
import salesApi from './api/salesApi.js';
import { NewSalePage, SaleBillsPage } from './index.js';

vi.mock('./api/salesApi.js', () => ({
  default: {
    lookupPosItem: vi.fn(),
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

describe('sales feature pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('adds scanned item to POS cart and synchronizes discount preset (FR-09, FR-10)', async () => {
    const user = userEvent.setup();
    salesApi.lookupPosItem.mockResolvedValue({
      data: {
        mode: 'exact',
        matches: [
          {
            stockSource: 'NEW',
            unitBarcodeId: 'u1',
            barcode: 'BC000001',
            itemName: 'Linen Shirt',
            size: 'M',
            mrpPaise: 100000,
            availableQty: 1,
          },
        ],
      },
    });

    render(
      <ToastProvider>
        <NewSalePage canViewCostPrice={false} />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/Scan Barcode or Search Item/), 'BC000001');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Linen Shirt (M)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '10%' }));
    expect(screen.getByText('₹900.00')).toBeInTheDocument();
  });

  it('hides Edit button on SaleBillsPage when Staff lacks canEditSaleBills (FR-29)', async () => {
    salesApi.list.mockResolvedValue({
      data: {
        items: [
          {
            id: 's1',
            billNumber: 'SB-0001',
            billDate: '2026-12-15T00:00:00.000Z',
            customerSnapshot: { name: 'Rajesh' },
            paymentMode: 'Cash',
            paymentCategory: 'Cash',
            netPayablePaise: 100000,
            items: [],
          },
        ],
        pagination: { page: 1, limit: 25, total: 1 },
      },
    });

    render(
      <ToastProvider>
        <SaleBillsPage canEditSaleBills={false} />
      </ToastProvider>
    );

    expect(await screen.findByText('SB-0001')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });
});
