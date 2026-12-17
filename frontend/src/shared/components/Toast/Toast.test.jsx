import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ToastProvider, useToast } from './index.jsx';

function DemoToastTrigger() {
  const { notify } = useToast();
  return (
    <button
      type="button"
      onClick={() => notify({ message: 'Sale saved successfully', variant: 'success' })}
    >
      Trigger
    </button>
  );
}

describe('Toast', () => {
  it('renders notification and allows dismissal', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <DemoToastTrigger />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Trigger' }));
    expect(screen.getByRole('status')).toHaveTextContent('Sale saved successfully');

    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
