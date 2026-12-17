import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../shared/index.js';
import partiesApi from './api/partiesApi.js';
import { DepartmentsPage, PartiesPage } from './index.js';

vi.mock('./api/partiesApi.js', () => ({
  default: {
    listParties: vi.fn(),
    createParty: vi.fn(),
    updateParty: vi.fn(),
    deleteParty: vi.fn(),
    listDepartments: vi.fn(),
    createDepartment: vi.fn(),
    updateDepartment: vi.fn(),
    deleteDepartment: vi.fn(),
  },
}));

describe('parties feature pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides Delete button for Staff on PartiesPage and shows it for Admin', async () => {
    partiesApi.listParties.mockResolvedValue({
      data: [{ id: 'p1', name: 'Apex Textiles', phone: '9876543210', address: '', gstNumber: '' }],
    });

    const { rerender } = render(
      <ToastProvider>
        <PartiesPage isAdmin={false} />
      </ToastProvider>
    );

    expect(await screen.findByText('Apex Textiles')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

    rerender(
      <ToastProvider>
        <PartiesPage isAdmin />
      </ToastProvider>
    );
    expect(await screen.findByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('renders DepartmentsPage list', async () => {
    partiesApi.listDepartments.mockResolvedValue({
      data: [{ id: 'd1', name: 'Shirts' }],
    });

    render(
      <ToastProvider>
        <DepartmentsPage isAdmin />
      </ToastProvider>
    );

    expect(await screen.findByText('Shirts')).toBeInTheDocument();
  });
});
