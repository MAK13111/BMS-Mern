import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/index.js';
import exchangesApi from './api/exchangesApi.js';
import { ReplacePage } from './index.js';

vi.mock('./api/exchangesApi.js', () => ({
  default: {
    lookupSoldBarcode: vi.fn(),
    lookupAvailableItem: vi.fn(),
    list: vi.fn(),
    create: vi.fn(),
  },
}));

describe('exchanges feature (ReplacePage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    exchangesApi.list.mockResolvedValue({
      data: { items: [], pagination: { page: 1, limit: 25, total: 0 } },
    });
  });

  it('adds returned and replacement items and displays net difference', async () => {
    const user = userEvent.setup();
    exchangesApi.lookupSoldBarcode.mockResolvedValue({
      data: { barcode: 'BC000001', itemName: 'Shirt M', mrpPaise: 100000 },
    });
    exchangesApi.lookupAvailableItem.mockResolvedValue({
      data: {
        matches: [
          {
            stockSource: 'NEW',
            unitBarcodeId: 'u2',
            barcode: 'BC000002',
            itemName: 'Shirt L',
            mrpPaise: 120000,
          },
        ],
      },
    });

    render(
      <ToastProvider>
        <ReplacePage />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/Sold Barcode/), 'BC000001');
    await user.click(screen.getByRole('button', { name: 'Add Returned' }));
    expect(await screen.findByText('Shirt M')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Available Barcode/), 'BC000002');
    await user.click(screen.getByRole('button', { name: 'Add New' }));
    expect(await screen.findByText('Shirt L')).toBeInTheDocument();

    expect(screen.getByText(/Customer Pays ₹200.00/)).toBeInTheDocument();
  });
});
