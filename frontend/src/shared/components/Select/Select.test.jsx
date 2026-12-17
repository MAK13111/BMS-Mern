import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Select from './index.jsx';

describe('Select', () => {
  it('filters options and selects an item', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Select
        label="Department"
        searchable
        options={[
          { value: 'shirts', label: 'Shirts' },
          { value: 'denim', label: 'Denim' },
        ]}
        onChange={onChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Department' }));
    await user.type(screen.getByLabelText('Search Department'), 'den');
    await user.click(screen.getByRole('option', { name: 'Denim' }));
    expect(onChange).toHaveBeenCalledWith('denim', { value: 'denim', label: 'Denim' });
  });
});
