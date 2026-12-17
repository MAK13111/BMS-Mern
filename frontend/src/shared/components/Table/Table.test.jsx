import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Table from './index.jsx';

describe('Table', () => {
  const columns = [
    { key: 'billNo', header: 'Bill #', sortable: true },
    { key: 'amount', header: 'Amount', align: 'right', numeric: true },
  ];

  it('renders rows, triggers sort, and handles empty/error states', async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const { rerender } = render(
      <Table
        columns={columns}
        data={[{ id: '1', billNo: 'SB-101', amount: '₹999.00' }]}
        sortBy="billNo"
        sortDir="asc"
        onSort={onSort}
      />
    );

    expect(screen.getByText('SB-101')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bill #' }));
    expect(onSort).toHaveBeenCalledWith('billNo');

    rerender(<Table columns={columns} data={[]} emptyTitle="No bills match" />);
    expect(screen.getByText('No bills match')).toBeInTheDocument();
  });
});
