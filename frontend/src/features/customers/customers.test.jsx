import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/index.js';
import customersApi from './api/customersApi.js';
import { CustomersPage } from './index.js';

vi.mock('./api/customersApi.js', () => ({
  default: {
    list: vi.fn(),
    getHistory: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

describe('customers feature', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists customers and opens history modal with sale bills', async () => {
    const user = userEvent.setup();
    customersApi.list.mockResolvedValue({
      data: {
        items: [{ id: 'c1', name: 'Rajesh', phone: '9876543210', outstandingCreditPaise: 50000 }],
      },
    });
    customersApi.getHistory.mockResolvedValue({
      data: {
        customer: { id: 'c1', name: 'Rajesh', outstandingCreditPaise: 50000 },
        saleBills: [
          {
            id: 'sb1',
            billNumber: 'SB-0001',
            billDate: '2026-12-15T00:00:00.000Z',
            paymentMode: 'Partial',
            netPayablePaise: 120000,
          },
        ],
        returnBills: [],
        exchangeBills: [],
      },
    });

    render(
      <ToastProvider>
        <CustomersPage />
      </ToastProvider>
    );

    expect(await screen.findByText('Rajesh')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'History' }));
    expect(await screen.findByText('SB-0001')).toBeInTheDocument();
  });
});
