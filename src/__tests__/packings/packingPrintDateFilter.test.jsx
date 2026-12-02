// @vitest-environment happy-dom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const queryParams = [];
const packing = {
  id: 'p1',
  packing_number: 'PCK-1',
  tanggal_packing: '2026-12-02T00:00:00.000Z',
  is_printed: true,
  last_printed_at: '2026-11-30T03:14:00.000Z',
  purchaseOrder: { po_number: 'PO-1', customer: { namaCustomer: 'DC A' }, delivery_date: '2026-12-05T00:00:00.000Z' },
  status: { status_name: 'Processing', status_code: 'PROCESSING PACKING' },
};

vi.mock('../../hooks/usePackingsQuery', () => ({
  usePackingsQuery: (params) => {
    queryParams.push(params);
    return {
      data: { packings: [packing], pagination: { currentPage: 1, totalPages: 1, totalItems: 1, itemsPerPage: 9999 } },
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    };
  },
}));
vi.mock('../../services/packingService', () => ({
  exportPackingStickerBulk: vi.fn(),
  exportPackingTandaTerimaGroupedBulk: vi.fn(),
  exportExcel: vi.fn(),
  previewExportExcel: vi.fn(),
  bulkUpdateTanggalPacking: vi.fn(),
}));
vi.mock('../../services/customerService', () => ({
  default: { getAllCustomers: vi.fn(async () => ({ data: { data: [] } })) },
}));
vi.mock('../../services/authService', () => ({
  default: { getCompanyData: () => ({ id: 'company-1' }) },
}));
vi.mock('../../services/toastService', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import PackingTableServerSide from '../../components/packings/PackingTableServerSide.jsx';

const latest = () => queryParams[queryParams.length - 1];

// DateFilter placeholders, in column order: tgl packing, tgl expired, tanggal print terakhir
const dateInputs = () => ({
  printFrom: screen.getAllByPlaceholderText('Dari')[2],
  printTo: screen.getAllByPlaceholderText('Sampai')[2],
});

describe('Packing table - tanggal print terakhir filter', () => {
  beforeEach(() => {
    queryParams.length = 0;
    sessionStorage.clear();
    localStorage.clear();
  });
  afterEach(() => cleanup());

  it('has a from / to filter under the column header', () => {
    render(<PackingTableServerSide />);

    expect(screen.getByText('Tanggal Print Terakhir')).toBeTruthy();
    expect(screen.getAllByPlaceholderText('Dari')).toHaveLength(3);
    expect(screen.getAllByPlaceholderText('Sampai')).toHaveLength(3);
  });

  it('sends the chosen days as print_date_start and print_date_end', async () => {
    render(<PackingTableServerSide />);
    expect(latest().filters).not.toHaveProperty('print_date_start');

    const { printFrom } = dateInputs();
    fireEvent.change(printFrom, { target: { value: '2026-11-30' } });
    await waitFor(() => expect(latest().filters.print_date_start).toBe('2026-11-30'));

    fireEvent.change(dateInputs().printTo, { target: { value: '2026-12-01' } });
    await waitFor(() => expect(latest().filters.print_date_end).toBe('2026-12-01'));
    expect(latest().filters).not.toHaveProperty('print_date');
  });
});
