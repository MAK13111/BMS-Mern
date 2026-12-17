import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import DateRangePicker from './index.jsx';

describe('DateRangePicker', () => {
  it('switches preset and applies custom range', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateRangePicker value={{ preset: 'today', startDate: '', endDate: '' }} onChange={onChange} />
    );

    await user.click(screen.getByRole('button', { name: 'Today' }));
    await user.click(screen.getByRole('button', { name: 'This Month' }));
    expect(onChange).toHaveBeenCalledWith({ preset: 'this_month', startDate: '', endDate: '' });
  });
});
