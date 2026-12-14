import { formatCurrency } from './formatUtils';

// Filter checklist tabel Invoice Penagihan. Disaring di sisi klien (semua baris
// sudah dimuat sekaligus), dan dikirim ke backend hanya saat export Excel.
export const EMPTY_VALUE = '__EMPTY__';

const toText = (value) => (value === undefined || value === null ? '' : String(value).trim());

const toAmountKey = (value) => {
  const amount = Number(value);
  return toText(value) === '' || Number.isNaN(amount) ? '' : amount.toFixed(2);
};

const byText = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });

const COLUMNS = {
  no_invoice_penagihan: {
    exportParam: 'no_invoice_penagihan_in',
    getKey: (row) => toText(row.no_invoice_penagihan),
  },
  no_po: {
    exportParam: 'no_po_in',
    getKey: (row) => toText(row.purchaseOrder?.po_number),
  },
  kepada: {
    exportParam: 'kode_customer_in',
    getKey: (row) => toText(row.purchaseOrder?.customer?.kodeCustomer),
    getLabel: (row) => {
      const customer = row.purchaseOrder?.customer;
      return `${customer?.namaCustomer || '-'} (${customer?.kodeCustomer})`;
    },
  },
  grand_total: {
    exportParam: 'grand_total_in',
    getKey: (row) => toAmountKey(row.grand_total),
    getLabel: (row) => formatCurrency(row.grand_total),
    labelForKey: (key) => formatCurrency(Number(key)),
    compare: (a, b) => Number(a.id) - Number(b.id),
  },
  status_codes: {
    exportParam: 'status_codes',
    getKey: (row) => toText(row.status?.status_code),
    getLabel: (row) => row.status?.status_name || row.status?.status_code,
  },
  kwitansi: {
    exportParam: 'kwitansi_in',
    getKey: (row) => toText(row.kwitansi?.no_kwitansi),
    emptyLabel: '(Kosong / Belum Ada Kwitansi)',
  },
  fakturPajak: {
    exportParam: 'faktur_pajak_in',
    getKey: (row) => toText(row.fakturPajak?.no_pajak || row.fakturPajak?.no_faktur_pajak),
    emptyLabel: '(Kosong / Belum Ada Faktur Pajak)',
  },
};

export const DROPDOWN_FILTER_IDS = Object.keys(COLUMNS);

const getRowKey = (column, row) => column.getKey(row) || (column.emptyLabel ? EMPTY_VALUE : '');

const getSelections = (columnFilters) =>
  (columnFilters || []).filter(
    ({ id, value }) => COLUMNS[id] && Array.isArray(value) && value.length > 0
  );

export const filterInvoiceRows = (rows, columnFilters, skipId) => {
  const selections = getSelections(columnFilters).filter(({ id }) => id !== skipId);
  if (selections.length === 0) return rows || [];

  return (rows || []).filter((row) =>
    selections.every(({ id, value }) => value.includes(getRowKey(COLUMNS[id], row)))
  );
};

// Opsi tiap kolom mengikuti pilihan di kolom LAIN (seperti filter Excel),
// sehingga pilihan lain di kolom yang sama tetap bisa ditambah.
export const buildInvoiceFilterOptions = (rows, columnFilters) => {
  const selections = getSelections(columnFilters);

  return Object.fromEntries(
    DROPDOWN_FILTER_IDS.map((id) => {
      const column = COLUMNS[id];
      const map = new Map();

      filterInvoiceRows(rows, columnFilters, id).forEach((row) => {
        const key = getRowKey(column, row);
        if (key && !map.has(key)) {
          map.set(key, key === EMPTY_VALUE ? column.emptyLabel : column.getLabel?.(row) || key);
        }
      });

      // Nilai yang sedang dipilih tetap tampil walau tidak ada di data saat ini
      (selections.find((s) => s.id === id)?.value || []).forEach((key) => {
        if (map.has(key)) return;
        const row = (rows || []).find((r) => getRowKey(column, r) === key);
        const label =
          key === EMPTY_VALUE
            ? column.emptyLabel
            : (row && column.getLabel?.(row)) || column.labelForKey?.(key) || key;
        map.set(key, label);
      });

      const options = Array.from(map, ([key, name]) => ({ id: key, name: String(name) }));
      options.sort((a, b) => {
        if (a.id === EMPTY_VALUE) return -1;
        if (b.id === EMPTY_VALUE) return 1;
        return (column.compare || byText)(a, b);
      });

      return [id, options];
    })
  );
};

export const toExportFilters = (columnFilters) =>
  Object.fromEntries(
    getSelections(columnFilters).map(({ id, value }) => [COLUMNS[id].exportParam, value])
  );
