import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ConfirmDialog from './index.jsx';

describe('ConfirmDialog', () => {
  it('requires acknowledgment checkbox when requireAcknowledge is true', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Restore Backup?"
        message="This will replace current store records."
        requireAcknowledge
        confirmLabel="Restore"
        onConfirm={onConfirm}
      />
    );

    const confirmBtn = screen.getByRole('button', { name: 'Restore' });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByRole('checkbox'));
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('hides confirm button and displays alert when blockedReason is present', () => {
    render(
      <ConfirmDialog
        open
        title="Delete Purchase Bill"
        blockedReason="Cannot delete Purchase Bill #PB-88 because 3 units have been sold."
        confirmLabel="Delete"
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('3 units have been sold');
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});
