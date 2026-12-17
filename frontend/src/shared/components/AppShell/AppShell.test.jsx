import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import AppShell from './index.jsx';

describe('AppShell', () => {
  it('renders navigation items, toggles collapse, and triggers navigation', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(
      <AppShell
        shopName="Urban Garments"
        activePath="/dashboard"
        onNavigate={onNavigate}
        lowStockCount={3}
        onOpenAlerts={vi.fn()}
        navGroups={[
          {
            label: 'MAIN',
            items: [
              { path: '/dashboard', label: 'Dashboard' },
              { path: '/sales/new', label: 'New Sale' },
            ],
          },
        ]}
      >
        <div>Workspace Body</div>
      </AppShell>
    );

    expect(screen.getByText('Urban Garments')).toBeInTheDocument();
    expect(screen.getByText('Workspace Body')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New Sale' }));
    expect(onNavigate).toHaveBeenCalledWith('/sales/new');

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  });
});
