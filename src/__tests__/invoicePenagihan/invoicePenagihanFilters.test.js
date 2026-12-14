import { describe, it, expect } from 'vitest';
import {
  EMPTY_VALUE,
  buildInvoiceFilterOptions,
  filterInvoiceRows,
  toExportFilters,
} from '../../utils/invoicePenagihanFilters';

const row = (no, kode, total, kwitansi) => ({
  no_invoice_penagihan: no,
  grand_total: total,
  purchaseOrder: { customer: { kodeCustomer: kode, namaCustomer: `DC ${kode}` } },
  kwitansi: kwitansi ? { no_kwitansi: kwitansi } : null,
});

const rows = [
  row('INV/2', 'PZ01', '7631201', 'KT/2'),
  row('INV/1', 'KZ01', '198552', 'KT/1'),
  row('INV/3', 'KZ01', '15262402', null),
];

const ids = (list) => list.map((o) => o.id);

describe('filter checklist invoice penagihan', () => {
  it('menampilkan nilai unik, angka diurutkan numerik, kosong paling atas', () => {
    const options = buildInvoiceFilterOptions(rows, []);
    expect(ids(options.kepada)).toEqual(['KZ01', 'PZ01']);
    expect(ids(options.grand_total)).toEqual(['198552.00', '7631201.00', '15262402.00']);
    expect(ids(options.kwitansi)).toEqual([EMPTY_VALUE, 'KT/1', 'KT/2']);
  });

  it('menyaring antar kolom, opsi kolom sendiri tidak ikut menyempit', () => {
    const filters = [{ id: 'kepada', value: ['KZ01'] }];
    expect(filterInvoiceRows(rows, filters)).toHaveLength(2);
    const options = buildInvoiceFilterOptions(rows, filters);
    expect(ids(options.kepada)).toEqual(['KZ01', 'PZ01']);
    expect(ids(options.no_invoice_penagihan)).toEqual(['INV/1', 'INV/3']);
  });

  it('bisa memilih baris tanpa kwitansi', () => {
    const result = filterInvoiceRows(rows, [{ id: 'kwitansi', value: [EMPTY_VALUE] }]);
    expect(result.map((r) => r.no_invoice_penagihan)).toEqual(['INV/3']);
  });

  it('mengabaikan filter teks lama yang tersimpan di session', () => {
    expect(filterInvoiceRows(rows, [{ id: 'kepada', value: 'abc' }])).toHaveLength(3);
  });

  it('memetakan pilihan ke parameter export', () => {
    expect(
      toExportFilters([
        { id: 'tanggal', value: { from: '2026-12-07' } },
        { id: 'kepada', value: ['KZ01'] },
        { id: 'status_codes', value: [] },
      ])
    ).toEqual({ kode_customer_in: ['KZ01'] });
  });
});
