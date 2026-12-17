import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/index.js';
import authApi from '../auth/api/authApi.js';
import { ToastProvider } from '../../shared/index.js';
import dashboardApi from './api/dashboardApi.js';
import { DashboardPage } from './index.js';

vi.mock('../auth/api/authApi.js', () => ({
  default: {
    getSetupStatus: vi.fn(),
    me: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    setupInitialAdmin: vi.fn(),
  },
}));

vi.mock('./api/dashboardApi.js', () => ({
  default: {
    getSnapshot: vi.fn(),
  },
}));

describe('DashboardPage live API integration (FR-18)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.getSetupStatus.mockResolvedValue({ data: { setupRequired: false } });
    authApi.me.mockResolvedValue({
      data: { id: 'u1', username: 'owner', role: 'Admin', isActive: true, permissions: {} },
    });
  });

  it('fetches and displays live KPI metrics from /api/dashboard', async () => {
    dashboardApi.getSnapshot.mockResolvedValue({
      data: {
        periodLabel: 'month',
        metrics: {
          sales: 12500,
          purchases: 8400,
          profit: 4100,
          canSeeProfit: true,
          cashSales: 10000,
          creditSales: 2500,
          creditPurchases: 0,
          receivables: 2500,
          receivableCount: 1,
          payables: 0,
          payableCount: 0,
          stockQty: 42,
          stockValue: 26000,
        },
        trend: [],
        monthlyProfit: [],
        paymentModes: [
          { name: 'Cash', value: 10000, color: '#0f7a68' },
          { name: 'Online / UPI', value: 0, color: '#4fb09b' },
          { name: 'Split', value: 0, color: '#dcbe88' },
          { name: 'Borrow', value: 2500, color: '#64748b' },
        ],
        topProducts: [],
        stockByDepartment: [],
        lowStock: [],
        todaySummary: { sales: 0, bills: 0, itemsSold: 0, averageBill: 0, counterCollected: 0, creditGiven: 0 },
        recentSales: [],
        recentPurchases: [],
        activities: [],
      },
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <DashboardPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    const salesMatches = await screen.findAllByText('₹12,500.00');
    expect(salesMatches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('₹4,100.00')).toBeInTheDocument();
    expect(screen.getByText('42 pcs')).toBeInTheDocument();
    expect(dashboardApi.getSnapshot).toHaveBeenCalledTimes(1);
  });
});
