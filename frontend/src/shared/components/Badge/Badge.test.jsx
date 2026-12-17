import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Badge, { StatusChip } from './index.jsx';

describe('Badge / StatusChip', () => {
  it('renders semantic bill statuses cleanly', () => {
    render(
      <>
        <Badge variant="Overdue">Overdue</Badge>
        <StatusChip variant="Paid">Paid</StatusChip>
      </>
    );

    expect(screen.getByText('Overdue').closest('.bms-badge')).toHaveClass('bms-badge--overdue');
    expect(screen.getByText('Paid').closest('.bms-badge')).toHaveClass('bms-badge--paid');
  });
});
