import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Input from './index.jsx';

describe('Input', () => {
  it('links label to input and displays error message', async () => {
    const user = userEvent.setup();
    render(<Input label="Phone Number" required prefix="+91" error="Invalid phone" />);

    const input = screen.getByLabelText(/Phone Number/);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid phone');
    await user.type(input, '9876543210');
    expect(input).toHaveValue('9876543210');
  });
});
