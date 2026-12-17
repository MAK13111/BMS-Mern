import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Skeleton from './index.jsx';

describe('Skeleton', () => {
  it('renders requested number of skeleton bars', () => {
    const { container } = render(<Skeleton count={4} height="14px" />);
    expect(container.querySelectorAll('.bms-skeleton')).toHaveLength(4);
  });
});
