import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/index.js';
import usersApi from './api/usersApi.js';
import { StaffPermissionsPage, UserManagementPage } from './index.js';

vi.mock('./api/usersApi.js', () => ({
  default: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    resetPassword: vi.fn(),
    updatePermissions: vi.fn(),
    remove: vi.fn(),
  },
}));

describe('users feature pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('disables self-delete and self-deactivate for signed-in Admin', async () => {
    usersApi.list.mockResolvedValue({
      data: [
        { id: 'u1', username: 'owner', role: 'Admin', isActive: true, permissions: {} },
        { id: 'u2', username: 'staff1', role: 'User', isActive: true, permissions: {} },
      ],
    });

    render(
      <ToastProvider>
        <UserManagementPage currentUserId="u1" />
      </ToastProvider>
    );

    expect(await screen.findByText('owner')).toBeInTheDocument();
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    expect(deleteButtons[0]).toBeDisabled();
    expect(deleteButtons[1]).toBeEnabled();
  });

  it('saves updated Staff permissions on StaffPermissionsPage', async () => {
    const user = userEvent.setup();
    usersApi.list.mockResolvedValue({
      data: [
        {
          id: 'u2',
          username: 'cashier',
          role: 'User',
          isActive: true,
          permissions: { canViewCostPrice: false, maxDiscountPct: 10 },
        },
      ],
    });
    usersApi.updatePermissions.mockResolvedValue({
      data: {
        id: 'u2',
        username: 'cashier',
        role: 'User',
        isActive: true,
        permissions: { canViewCostPrice: true, maxDiscountPct: 10 },
      },
    });

    render(
      <ToastProvider>
        <StaffPermissionsPage />
      </ToastProvider>
    );

    expect(await screen.findByText('cashier')).toBeInTheDocument();
    await user.click(screen.getByLabelText(/View Purchase Cost Prices/));
    await user.click(screen.getByRole('button', { name: 'Save Permissions' }));
    expect(usersApi.updatePermissions).toHaveBeenCalledWith(
      'u2',
      expect.objectContaining({ canViewCostPrice: true })
    );
  });
});
