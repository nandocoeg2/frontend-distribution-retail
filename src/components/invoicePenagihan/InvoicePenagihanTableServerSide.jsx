import React, { useMemo, useImperativeHandle, forwardRef, useCallback } from 'react';
import { createColumnHelper, useReactTable } from '@tanstack/react-table';
import { PencilIcon, TrashIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { StatusBadge } from '../ui/Badge';
import { useInvoicePenagihanQuery } from '../../hooks/useInvoicePenagihanQuery';
import { formatCurrency, formatDate } from '../../utils/formatUtils';
import { useServerSideTable } from '../../hooks/useServerSideTable';
import { DataTable, DataTablePagination, TableFooterCell } from '../table';
import AutocompleteCheckboxLimitTag from '../common/AutocompleteCheckboxLimitTag';
import authService from '../../services/authService';
import DateFilter from '../common/DateFilter';
import {
  DROPDOWN_FILTER_IDS,
  buildInvoiceFilterOptions,
  filterInvoiceRows,
  toExportFilters,
} from '../../utils/invoicePenagihanFilters';

const columnHelper = createColumnHelper();

const resolveStatusVariant = (status) => {
  const value = typeof status === 'string' ? status.toLowerCase() : '';

  if (!value) {
    return 'secondary';
  }

  if (value.includes('completed') || value.includes('paid')) {
    return 'success';
  }

  if (value.includes('cancelled') || value.includes('failed') || value.includes('overdue')) {
    return 'danger';
  }

  if (value.includes('processed')) {
    return 'primary';
  }

  if (value.includes('processing')) {
    return 'warning';
  }

  if (value.includes('pending')) {
    return 'secondary';
  }

  return 'default';
};

const renderDropdownHeader = (title) => ({ column, table }) => (
  <div className="space-y-0.5" onClick={(e) => e.stopPropagation()}>
    <div className="font-medium text-xs">{title}</div>
    <AutocompleteCheckboxLimitTag
      options={table.options.meta.filterOptions[column.id]}
      value={Array.isArray(column.getFilterValue()) ? column.getFilterValue() : []}
      onChange={(e) => column.setFilterValue(e.target.value)}
      placeholder="All"
      displayKey="name"
      valueKey="id"
      limitTags={1}
      size="small"
      fetchOnClose
      showSelectAll
      sx={{ minWidth: '100px' }}
    />
  </div>
);

// Helper function to check if cancel is allowed
const isCancelAllowed = (invoice) => {
  if (!invoice?.status) {
    return false;
  }

  const normalize = (value) => {
    if (!value) {
      return '';
    }
    return value.toString().trim().toLowerCase().replace(/_/g, ' ');
  };

  const normalizedCode = normalize(invoice.status.status_code);
  const normalizedName = normalize(invoice.status.status_name);

  // Cancel NOT allowed for already cancelled or completed invoices
  const disallowedStatuses = ['cancelled invoice penagihan', 'completed invoice penagihan', 'paid invoice penagihan'];

  return !disallowedStatuses.some(s => normalizedCode.includes(s) || normalizedName.includes(s));
};

const InvoicePenagihanTableServerSide = forwardRef(({
  selectedInvoices = [],
  onSelectionChange,
  onBulkCancel,
  onBulkDelete,
  isCancelling = false,
  isDeleting = false,
  hasSelectedInvoices = false,
  selectedInvoiceId = null,
  onRowClick,
}, ref) => {
  const companyId = authService.getCompanyData()?.id;
  const getQueryParams = useMemo(
    () => ({ filters, ...rest }) => {
      const mappedFilters = { ...filters };

      // Handle date range
      if (mappedFilters.tanggal) {
        if (mappedFilters.tanggal.from) mappedFilters.tanggal_start = mappedFilters.tanggal.from;
        if (mappedFilters.tanggal.to) mappedFilters.tanggal_end = mappedFilters.tanggal.to;
        delete mappedFilters.tanggal;
      }

      // Filter checklist disaring di sisi klien, jangan dikirim ke backend
      DROPDOWN_FILTER_IDS.forEach((id) => delete mappedFilters[id]);

      return {
        ...rest,
        filters: {
          ...mappedFilters,
          ...(companyId ? { companyId } : {}),
        },
      };
    },
    [companyId]
  );

  const todayStr = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const initialColumnFilters = useMemo(() => [
    {
      id: 'tanggal',
      value: { from: todayStr, to: todayStr },
    },
  ], [todayStr]);

  const {
    data: invoices,
    pagination,
    setPage,
    hasActiveFilters,
    isLoading,
    isFetching,
    error,
    resetFilters,
    tableOptions,
    columnFilters,
  } = useServerSideTable({
    queryHook: useInvoicePenagihanQuery,
    selectData: (response) => response?.invoices ?? [],
    selectPagination: (response) => response?.pagination,
    initialPage: 1,
    initialLimit: 9999,
    initialColumnFilters,
    getQueryParams,
    columnFilterDebounceMs: 0,
    storageKey: 'invoice-penagihan',
  });

  const rows = useMemo(
    () => filterInvoiceRows(invoices, columnFilters),
    [invoices, columnFilters]
  );

  const filterOptions = useMemo(
    () => buildInvoiceFilterOptions(invoices, columnFilters),
    [invoices, columnFilters]
  );

  const handleSelectAllInternalToggle = useCallback(() => {
    const currentPageInvoiceIds = rows.map((inv) => inv.id).filter(Boolean);

    const allCurrentPageSelected = currentPageInvoiceIds.every((id) =>
      selectedInvoices.includes(id)
    );

    if (allCurrentPageSelected) {
      currentPageInvoiceIds.forEach((id) => {
        if (selectedInvoices.includes(id) && onSelectionChange) {
          onSelectionChange(id, false);
        }
      });
    } else {
      currentPageInvoiceIds.forEach((id) => {
        if (!selectedInvoices.includes(id) && onSelectionChange) {
          onSelectionChange(id, true);
        }
      });
    }
  }, [rows, selectedInvoices, onSelectionChange]);

  // Expose getFilters method to parent via ref
  useImperativeHandle(ref, () => ({
    getFilters: () => {
      // Get current column filters from table state
      const columnFilters = tableOptions?.state?.columnFilters || [];
      const filters = toExportFilters(columnFilters);

      const tanggal = columnFilters.find((f) => f.id === 'tanggal')?.value;
      if (tanggal?.from) filters.tanggal_start = tanggal.from;
      if (tanggal?.to) filters.tanggal_end = tanggal.to;

      if (companyId) {
        filters.companyId = companyId;
      }

      // Sertakan sorting tabel agar hasil export Excel berurutan sama dengan di sistem
      const sorting = tableOptions?.state?.sorting || [];
      if (sorting.length > 0) {
        filters.sortBy = sorting[0].id;
        filters.sortOrder = sorting[0].desc ? 'desc' : 'asc';
      }

      return filters;
    },
  }));

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'select',
        size: 40,
        header: ({ table }) => {
          const { selectedInvoices, onToggleAll } = table.options.meta;
          const currentPageInvoiceIds = table.options.data.map((inv) => inv.id).filter(Boolean);

          const isAllSelected =
            currentPageInvoiceIds.length > 0 &&
            currentPageInvoiceIds.every((id) => selectedInvoices.includes(id));

          const isIndeterminate =
            currentPageInvoiceIds.some((id) => selectedInvoices.includes(id)) &&
            !isAllSelected;

          return (
            <input
              type="checkbox"
              checked={isAllSelected}
              ref={(input) => { if (input) input.indeterminate = isIndeterminate; }}
              onChange={onToggleAll}
              onClick={(e) => e.stopPropagation()}
              className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
          );
        },
        cell: ({ row, table }) => (
          <input
            type="checkbox"
            checked={table.options.meta.selectedInvoices.includes(row.original.id)}
            onChange={(e) => table.options.meta.onSelectionChange?.(row.original.id, e.target.checked)}
            onClick={(e) => e.stopPropagation()}
            className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
          />
        ),
        enableSorting: false,
        enableColumnFilter: false,
      }),
      columnHelper.accessor('tanggal', {
        id: 'tanggal',
        header: ({ column }) => {
          const filterValue = column.getFilterValue() || { from: '', to: '' };
          return (
            <div className="space-y-1">
              <div className="font-medium text-xs">Tanggal</div>
              <div className="flex flex-col gap-0.5">
                <DateFilter
                  value={filterValue.from ?? ''}
                  onChange={(val) => { column.setFilterValue({ ...filterValue, from: val }); setPage(1); }}
                  placeholder="Dari"
                />
                <DateFilter
                  value={filterValue.to ?? ''}
                  onChange={(val) => { column.setFilterValue({ ...filterValue, to: val }); setPage(1); }}
                  placeholder="Sampai"
                />
              </div>
            </div>
          );
        },
        cell: (info) => (
          <div className="text-xs text-gray-900">
            {formatDate(info.getValue())}
          </div>
        ),
        enableSorting: true,
        enableColumnFilter: false,
      }),
      columnHelper.accessor('no_invoice_penagihan', {
        id: 'no_invoice_penagihan',
        header: renderDropdownHeader('No Invoice'),
        cell: (info) => (
          <div className="text-xs font-medium text-gray-900">
            {info.getValue() || '-'}
          </div>
        ),
      }),
      columnHelper.accessor((row) => row.purchaseOrder?.po_number, {
        id: 'no_po',
        header: renderDropdownHeader('No PO'),
        cell: (info) => (
          <div className="text-xs text-gray-900">
            {info.getValue() || '-'}
          </div>
        ),
        enableSorting: false,
      }),
      columnHelper.accessor('purchaseOrder.customer.namaCustomer', {
        id: 'kepada',
        header: renderDropdownHeader('Customer'),
        cell: (info) => {
          const customer = info.row.original?.purchaseOrder?.customer;
          const customerName = customer?.namaCustomer || '-';
          const customerCode = customer?.kodeCustomer || '-';
          const groupName = customer?.groupCustomer?.nama_group || '';
          return (
            <div>
              <div className="text-xs text-gray-900">{`${customerName} (${customerCode})`}</div>
              {groupName && (
                <div className="text-xs text-gray-500">{groupName}</div>
              )}
            </div>
          );
        },
      }),
      columnHelper.accessor('grand_total', {
        id: 'grand_total',
        header: renderDropdownHeader('Total'),
        cell: (info) => (
          <div className="text-xs text-gray-900">
            {formatCurrency(info.getValue())}
          </div>
        ),
        enableSorting: true,
        enableColumnFilter: true,
      }),
      columnHelper.accessor((row) => row.status?.status_name || row.status?.status_code, {
        id: 'status_codes',
        header: renderDropdownHeader('Status'),
        cell: (info) => (
          <StatusBadge
            status={info.getValue() || 'Unknown'}
            variant={resolveStatusVariant(info.getValue())}
            size="sm"
            dot
          />
        ),
      }),
      columnHelper.display({
        id: 'kwitansi',
        header: renderDropdownHeader('Kwitansi'),
        cell: ({ row }) => {
          const invoice = row.original;
          const hasKwitansi = Boolean(invoice?.kwitansiId || invoice?.kwitansi?.id);

          return (
            <div className="flex flex-col items-center justify-center space-y-1">
              {hasKwitansi && invoice?.kwitansi?.no_kwitansi ? (
                <div className="text-center">
                  <div className="text-xs text-gray-900">
                    {invoice.kwitansi.no_kwitansi}
                  </div>
                </div>
              ) : (
                <span className="text-xs text-gray-400">-</span>
              )}
            </div>
          );
        },
        enableSorting: false,
      }),
      columnHelper.display({
        id: 'fakturPajak',
        header: renderDropdownHeader('Faktur Pajak'),
        cell: ({ row }) => {
          const invoice = row.original;
          const hasFaktur = Boolean(invoice?.fakturPajakId || invoice?.fakturPajak?.id);

          return (
            <div className="flex flex-col items-center justify-center space-y-1">
              {hasFaktur && (invoice?.fakturPajak?.no_pajak || invoice?.fakturPajak?.no_faktur_pajak) ? (
                <div className="text-center">
                  <div className="text-xs text-gray-900">
                    {invoice.fakturPajak.no_pajak || invoice.fakturPajak.no_faktur_pajak}
                  </div>
                </div>
              ) : (
                <span className="text-xs text-gray-400">-</span>
              )}
            </div>
          );
        },
        enableSorting: false,
      }),
    ],
    [setPage]
  );

  const table = useReactTable({
    ...tableOptions,
    data: rows,
    columns,
    meta: {
      filterOptions,
      selectedInvoices,
      onSelectionChange,
      onToggleAll: handleSelectAllInternalToggle,
    },
  });

  const loading = isLoading || isFetching;

  // Calculate accumulated grand total
  const totalGrandTotal = useMemo(() => {
    return rows.reduce((sum, invoice) => sum + (parseFloat(invoice.grand_total) || 0), 0);
  }, [rows]);

  return (
    <div className="space-y-4">
      {(hasActiveFilters || hasSelectedInvoices) && (
        <div className="flex justify-between items-center p-2 bg-blue-50 rounded border border-blue-100">
          {hasSelectedInvoices ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-green-700">
                {selectedInvoices.length} dipilih
              </span>
              {onBulkCancel && (
                <button
                  onClick={onBulkCancel}
                  disabled={isCancelling || isDeleting}
                  className={`inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-white rounded transition-colors ${
                    isCancelling || isDeleting
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-orange-500 hover:bg-orange-600'
                  }`}
                >
                  {isCancelling ? (
                    <>
                      <svg className="animate-spin -ml-0.5 mr-1.5 h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Membatalkan...
                    </>
                  ) : (
                    <>
                      <XCircleIcon className="h-3.5 w-3.5 mr-1" />
                      Cancel
                    </>
                  )}
                </button>
              )}
              {onBulkDelete && (
                <button
                  onClick={onBulkDelete}
                  disabled={isCancelling || isDeleting}
                  className={`inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-white rounded transition-colors ${
                    isCancelling || isDeleting
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {isDeleting ? (
                    <>
                      <svg className="animate-spin -ml-0.5 mr-1.5 h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Menghapus...
                    </>
                  ) : (
                    <>
                      <TrashIcon className="h-3.5 w-3.5 mr-1" />
                      Hapus
                    </>
                  )}
                </button>
              )}
            </div>
          ) : <div />}
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-800 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors"
            >
              Reset Filter
            </button>
          )}
        </div>
      )}

      <DataTable
        table={table}
        isLoading={loading}
        error={error}
        hasActiveFilters={hasActiveFilters}
        loadingMessage="Memuat data invoice penagihan..."
        emptyMessage="Tidak ada data invoice penagihan."
        emptyFilteredMessage="Tidak ada data yang sesuai dengan pencarian."
        wrapperClassName="overflow-x-auto overflow-y-auto min-h-[300px] max-h-[calc(85vh-300px)]"
        tableClassName="min-w-full bg-white border border-gray-200 text-xs table-fixed"
        headerRowClassName="bg-gray-50"
        headerCellClassName="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
        bodyClassName="bg-white divide-y divide-gray-100"
        rowClassName="hover:bg-gray-50 cursor-pointer h-8"
        getRowClassName={({ row }) => {
          if (!row || !row.original) {
            return undefined;
          }
          const isSelected = selectedInvoiceId === row.original.id;
          const isChecked = selectedInvoices.includes(row.original.id);
          if (isSelected) {
            return 'bg-blue-200 border-l-4 border-blue-600 font-medium text-gray-900';
          }
          if (isChecked) {
            return 'bg-emerald-100 border-l-2 border-emerald-500 text-gray-900';
          }
          return undefined;
        }}
        onRowClick={(rowData, event) => {
          if (onRowClick) {
            onRowClick(rowData);
          }
        }}
        selectedRowId={selectedInvoiceId}
        cellClassName="px-2 py-1 whitespace-nowrap text-xs text-gray-900"
        emptyCellClassName="px-2 py-1 text-center text-xs text-gray-500"
        footerRowClassName={`bg-gray-200 font-bold sticky bottom-0 ${(pagination?.totalItems || 0) > 0 ? 'z-10' : 'z-0'}`}
        footerContent={
          <tr>
            {table.getVisibleLeafColumns().map((column) => (
              <td
                key={column.id}
                className="px-2 py-1 text-xs border-t border-gray-300 text-center"
              >
                <TableFooterCell column={column} table={table} />
              </td>
            ))}
          </tr>
        }
      />
    </div>
  );
});

export default InvoicePenagihanTableServerSide;
