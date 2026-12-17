import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import auditApi from './api/auditApi.js';
import { AuditLogPage } from './index.js';

vi.mock('./api/auditApi.js', () => ({
  default: {
    list: vi.fn(),
  },
}));

describe('audit feature', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders audit log entries fetched from API', async () => {
    auditApi.list.mockResolvedValue({
      data: {
        items: [
          {
            id: 'a1',
            createdAt: '2026-12-15T10:00:00.000Z',
            actorUsername: 'owner',
            actionCategory: 'USER_CREATE',
            targetId: 'u2',
            summary: 'Created User account "staff1"',
          },
        ],
        pagination: { page: 1, limit: 25, total: 1 },
      },
    });

    render(<AuditLogPage />);
    expect(await screen.findByText('Created User account "staff1"')).toBeInTheDocument();
    expect(screen.getByText('owner')).toBeInTheDocument();
  });
});
