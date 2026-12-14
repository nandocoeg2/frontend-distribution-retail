import React, { createRef } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import InvoicePenagihanTableServerSide from '../../components/invoicePenagihan/InvoicePenagihanTableServerSide';

const invoice = (id, no, kode) => ({
  id,
  no_invoice_penagihan: no,
  tanggal: '2026-12-07',
  grand_total: '1000',
  purchaseOrder: { customer: { kodeCustomer: kode, namaCustomer: `DC ${kode}` } },
});

const invoices = [invoice('1', 'INV/1', 'KZ01'), invoice('2', 'INV/2', 'PZ01')];

vi.mock('../../hooks/useInvoicePenagihanQuery', () => ({
  useInvoicePenagihanQuery: () => ({
    data: { invoices, pagination: { totalItems: 2 } },
    isLoading: false,
  }),
}));

vi.mock('../../services/authService', () => ({
  default: { getCompanyData: () => ({ id: 'c1' }) },
}));

describe('dropdown filter Invoice Penagihan', () => {
  beforeEach(() => sessionStorage.clear());

  it('memilih No Invoice menyaring tabel dan ikut terkirim saat export', () => {
    const ref = createRef();
    render(<InvoicePenagihanTableServerSide ref={ref} />);

    const header = screen.getByText('No Invoice').parentElement;
    fireEvent.focus(within(header).getByPlaceholderText('All'));
    fireEvent.click(screen.getAllByText('INV/2').find((el) => el.closest('li')));
    expect(screen.getByText('INV/1', { selector: 'td div' })).toBeTruthy();
    fireEvent.mouseDown(document.body);

    expect(screen.queryByText('INV/1', { selector: 'td div' })).toBeNull();
    expect(screen.getByText('INV/2', { selector: 'td div' })).toBeTruthy();
    expect(ref.current.getFilters()).toMatchObject({
      no_invoice_penagihan_in: ['INV/2'],
      companyId: 'c1',
    });
  });
});
