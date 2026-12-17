import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import authApi from '../features/auth/api/authApi.js';
import { setAuthToken } from '../shared/api/httpClient.js';
import App from './App.jsx';

vi.mock('../features/auth/api/authApi.js', () => ({
  default: {
    getSetupStatus: vi.fn(),
    setupInitialAdmin: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
  },
}));

describe('Vastraa BMS 10-section accordion navigation and role guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('hides Settings & Admin sections and renders Access Restricted when Staff visits /admin/users', async () => {
    setAuthToken('staff-jwt');
    authApi.getSetupStatus.mockResolvedValue({ data: { setupRequired: false } });
    authApi.me.mockResolvedValue({
      data: { id: 'u2', username: 'cashier', role: 'User', isActive: true, permissions: {} },
    });

    render(<App initialEntries={['/admin/users']} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only the Shop Owner (Admin) can access'
    );
    expect(screen.queryByRole('button', { name: 'Admin' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Purchase' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sales' })).toBeInTheDocument();
  });

  it('shows all 10 top-level sidebar sections for Admin and expands Purchase sub-items', async () => {
    const user = userEvent.setup();
    setAuthToken('admin-jwt');
    authApi.getSetupStatus.mockResolvedValue({ data: { setupRequired: false } });
    authApi.me.mockResolvedValue({
      data: { id: 'u1', username: 'owner', role: 'Admin', isActive: true, permissions: {} },
    });

    render(<App initialEntries={['/dashboard']} />);

    expect(await screen.findByText('Good day, owner', {}, { timeout: 6000 })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    for (const tabLabel of [
      'Purchase',
      'Sales',
      'Parties',
      'Department',
      'Inventory',
      'Reports',
      'Tally',
      'Settings',
      'Admin',
    ]) {
      expect(within(nav).getByRole('button', { name: tabLabel })).toBeInTheDocument();
    }

    await user.click(within(nav).getByRole('button', { name: 'Purchase' }));
    expect(await within(nav).findByRole('link', { name: 'New Purchase' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Purchase Bills' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Purchase Return' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Barcode Labels' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Borrow (Payables)' })).toBeInTheDocument();
  });

  it('toggles between light and dark mode from the topbar and persists the choice', async () => {
    const user = userEvent.setup();
    setAuthToken('staff-jwt');
    authApi.getSetupStatus.mockResolvedValue({ data: { setupRequired: false } });
    authApi.me.mockResolvedValue({
      data: { id: 'u2', username: 'cashier', role: 'User', isActive: true, permissions: {} },
    });

    render(<App initialEntries={['/admin/users']} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only the Shop Owner (Admin) can access'
    );

    const toDark = screen.getByRole('button', { name: 'Switch to dark mode' });
    await user.click(toDark);
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('bms:theme')).toBe('dark');

    const toLight = await screen.findByRole('button', { name: 'Switch to light mode' });
    await user.click(toLight);
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('bms:theme')).toBe('light');
  });
});
