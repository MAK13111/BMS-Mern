import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import authApi from './api/authApi.js';
import { AuthGatePage, AuthProvider } from './index.js';

vi.mock('./api/authApi.js', () => ({
  default: {
    getSetupStatus: vi.fn(),
    setupInitialAdmin: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
  },
}));

describe('auth feature', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('shows Create Admin Account when zero users exist and validates password match (FR-01)', async () => {
    const user = userEvent.setup();
    authApi.getSetupStatus.mockResolvedValue({ data: { setupRequired: true } });

    render(
      <AuthProvider>
        <AuthGatePage />
      </AuthProvider>
    );

    expect(await screen.findByText('Create Admin Account')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Username/), 'owner');
    await user.type(screen.getByLabelText(/^Password/), 'secret12');
    await user.type(screen.getByLabelText(/Confirm Password/), 'mismatch');
    await user.click(screen.getByRole('button', { name: 'Create Admin & Sign In' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.');
    expect(authApi.setupInitialAdmin).not.toHaveBeenCalled();
  });

  it('shows Sign In form when users exist and submits credentials (FR-02)', async () => {
    const user = userEvent.setup();
    authApi.getSetupStatus.mockResolvedValue({ data: { setupRequired: false } });
    authApi.login.mockRejectedValue(new Error('Account is deactivated. Contact your Admin.'));

    render(
      <AuthProvider>
        <AuthGatePage />
      </AuthProvider>
    );

    expect(await screen.findByText('Sign In to BMS')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Username/), 'staff1');
    await user.type(screen.getByLabelText(/^Password/), 'secret12');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Account is deactivated. Contact your Admin.'
    );
  });

  it('displays connection error and Retry button when setup-status fails', async () => {
    const user = userEvent.setup();
    authApi.getSetupStatus
      .mockRejectedValueOnce(new Error('An unexpected server error occurred'))
      .mockResolvedValueOnce({ data: { setupRequired: true } });

    render(
      <AuthProvider>
        <AuthGatePage />
      </AuthProvider>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An unexpected server error occurred'
    );
    await user.click(screen.getByRole('button', { name: 'Retry Connection' }));
    expect(await screen.findByText('Create Admin Account')).toBeInTheDocument();
  });
});
