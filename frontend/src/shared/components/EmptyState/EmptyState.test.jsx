import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import EmptyState from './index.jsx';

describe('EmptyState', () => {
  it('renders title, description, and optional CTA action', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState
        title="No sales yet"
        description="Scan a barcode or create a sale to see records."
        actionLabel="Record First Sale"
        onAction={onAction}
      />
    );

    expect(screen.getByText('No sales yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record First Sale' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
