import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Modal from './index.jsx';

describe('Modal', () => {
  it('renders dialog content when open and closes on Escape unless busy', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open title="Edit Bill" onClose={onClose}>
        <p>Modal content</p>
      </Modal>
    );

    expect(screen.getByRole('dialog', { name: 'Edit Bill' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <Modal open busy title="Edit Bill" onClose={onClose}>
        <p>Modal content</p>
      </Modal>
    );
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
