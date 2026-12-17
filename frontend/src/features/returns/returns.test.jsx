import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/index.js';
import { partiesApi } from '../parties/index.js';
import returnsApi from './api/returnsApi.js';
import { PurchaseReturnPage, SalesReturnPage } from './index.js';

vi.mock('../parties/index.js', () => ({
  partiesApi: {
    listParties: vi.fn(),
  },
}));

vi.mock('../sales/index.js', () => ({
  salesApi: {
    list: vi.fn(),
  },
}));

vi.mock('./api/returnsApi.js', () => ({
  default: {
    lookupAvailableBarcode: vi.fn(),
    lookupSoldBarcode: vi.fn(),
    listPurchaseReturns: vi.fn(),
    createPurchaseReturn: vi.fn(),
    listSalesReturns: vi.fn(),
    createSalesReturn: vi.fn(),
  },
}));

describe('returns feature (PurchaseReturnPage)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    partiesApi.listParties.mockResolvedValue({ data: [{ id: 'p1', name: 'Apex Textiles' }] });
    returnsApi.listPurchaseReturns.mockResolvedValue({
      data: { items: [], pagination: { page: 1, limit: 25, total: 0 } },
    });
  });

  it('adds an available barcode to return list', async () => {
    const user = userEvent.setup();
    returnsApi.lookupAvailableBarcode.mockResolvedValue({
      data: { id: 'b1', barcode: 'BC000001', itemName: 'Denim Jeans', size: '32', buyRatePaise: 75000 },
    });

    render(
      <ToastProvider>
        <PurchaseReturnPage />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/Scan or Enter Unsold Barcode/), 'BC000001');
    await user.click(screen.getByRole('button', { name: 'Add Barcode' }));

    expect(await screen.findByText('Denim Jeans')).toBeInTheDocument();
  });

  it('switches SalesReturnPage to Barcode Scan mode and adds sold barcode', async () => {
    const user = userEvent.setup();
    returnsApi.listSalesReturns.mockResolvedValue({
      data: { items: [], pagination: { page: 1, limit: 25, total: 0 } },
    });
    returnsApi.lookupSoldBarcode.mockResolvedValue({
      data: { barcode: 'BC000002', itemName: 'Polo Tee', size: 'L', mrpPaise: 89900 },
    });

    render(
      <ToastProvider>
        <SalesReturnPage />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Barcode Scan' }));
    await user.type(screen.getByLabelText(/Scan Sold Barcode/), 'BC000002');
    await user.click(screen.getByRole('button', { name: 'Add Barcode' }));

    expect(await screen.findByText('Polo Tee')).toBeInTheDocument();
  });
});
