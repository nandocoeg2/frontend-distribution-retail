import React, { useMemo, useCallback, useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { createColumnHelper, useReactTable } from '@tanstack/react-table';
import { TrashIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { StatusBadge } from '../ui/Badge';
import { formatDate, resolveStatusVariant } from '../../utils/modalUtils';
import { usePurchaseOrdersQuery } from '../../hooks/usePurchaseOrdersQuery';
import { termOfPaymentService } from '../../services/termOfPaymentService';
import customerService from '../../services/customerService';
import authService from '../../services/authService';
import AutocompleteCheckboxLimitTag from '../common/AutocompleteCheckboxLimitTag';
import { useServerSideTable } from '../../hooks/useServerSideTable';
import { DataTable, TableFooterCell } from '../table';
import DateFilter from '../common/DateFilter';

const columnHelper = createColumnHelper();

const TextColumnFilter = ({ column, placeholder = "..." }) => {
  const filterValue = column.getFilterValue();
  const [value, setValue] = useState(filterValue ?? '');

  useEffect(() => {
    setValue(filterValue ?? '');
  }, [filterValue]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      column.setFilterValue(value);
    }
  };

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      className="w-full px-1 py-0.5 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
      onClick={(e) => e.stopPropagation()}
    />
  );
};

const PurchaseOrderTableServerSide = forwardRef(({
  onViewDetail,
  selectedOrders = [],
  onSelectionChange,
  onBulkProcess,
  onBulkCancel,
  onBulkDelete,
  isProcessing = false,
  isCancelling = false,
  isDeleting = false,
  hasSelectedOrders = false,
  selectedOrderId = null,
}, ref) => {
  const globalFilterConfig = useMemo(
    () => ({
      enabled: true,
      initialValue: '',
      debounceMs: 500,
    }),
    []
  );

  // Get companyId from logged-in user's localStorage
  const companyId = authService.getCompanyData()?.id || null;

  const getQueryParams = useMemo(
    () => ({ filters, ...rest }) => {
      const mappedFilters = { ...filters };

      // Always add companyId filter to ensure data is filtered by the logged-in user's company
      if (companyId) {
        mappedFilters.companyId = companyId;
      }

      if (mappedFilters.po_number) {
        if (Array.isArray(mappedFilters.po_number) && mappedFilters.po_number.length === 0) {
          delete mappedFilters.po_number;
        }
      }

      if (mappedFilters.customer) {
        if (Array.isArray(mappedFilters.customer) && mappedFilters.customer.length > 0) {
          mappedFilters.customerIds = mappedFilters.customer;
        }
        delete mappedFilters.customer;
      }

      if (mappedFilters.top) {
        if (Array.isArray(mappedFilters.top) && mappedFilters.top.length > 0) {
          mappedFilters.termin_bayar_ids = mappedFilters.top;
        }
        delete mappedFilters.top;
      }

      if (mappedFilters.status) {
        if (Array.isArray(mappedFilters.status) && mappedFilters.status.length > 0) {
          mappedFilters.status_codes = mappedFilters.status;
        }
        delete mappedFilters.status;
      }

      if (mappedFilters.tanggal_masuk_po && typeof mappedFilters.tanggal_masuk_po === 'object') {
        if (mappedFilters.tanggal_masuk_po.from) {
          mappedFilters.tanggal_masuk_po_from = mappedFilters.tanggal_masuk_po.from;
        }
        if (mappedFilters.tanggal_masuk_po.to) {
          mappedFilters.tanggal_masuk_po_to = mappedFilters.tanggal_masuk_po.to;
        }
        delete mappedFilters.tanggal_masuk_po;
      }

      if (mappedFilters.delivery_date && typeof mappedFilters.delivery_date === 'object') {
        if (mappedFilters.delivery_date.from) {
          mappedFilters.delivery_date_from = mappedFilters.delivery_date.from;
        }
        if (mappedFilters.delivery_date.to) {
          mappedFilters.delivery_date_to = mappedFilters.delivery_date.to;
        }
        delete mappedFilters.delivery_date;
      }

      return {
        ...rest,
        filters: mappedFilters,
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
      id: 'tanggal_masuk_po',
      value: { from: todayStr, to: todayStr },
    },
  ], [todayStr]);

  const {
    data: orders,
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
    queryHook: usePurchaseOrdersQuery,
    selectData: (response) => response?.purchaseOrders ?? [],
    selectPagination: (response) => response?.pagination,
    initialPage: 1, // Force page 1
    initialLimit: 9999, // Force fetching all data
    globalFilter: globalFilterConfig,
    columnFilterDebounceMs: 0, // Disable debounce to trigger immediately on manual commit
    initialColumnFilters,
    getQueryParams,
    storageKey: 'purchase-orders',
  });

  const handleSelectAllInternalToggle = useCallback(() => {
    const currentPageOrderIds = orders.map((order) => order.id).filter(Boolean);

    const allCurrentPageSelected = currentPageOrderIds.every((id) =>
      selectedOrders.includes(id)
    );

    if (allCurrentPageSelected) {
      // Deselect all on current page
      currentPageOrderIds.forEach((id) => {
        if (selectedOrders.includes(id) && onSelectionChange) {
          onSelectionChange(id, false);
        }
      });
    } else {
      // Select all on current page
      currentPageOrderIds.forEach((id) => {
        if (!selectedOrders.includes(id) && onSelectionChange) {
          onSelectionChange(id, true);
        }
      });
    }
  }, [orders, selectedOrders, onSelectionChange]);

  const [termOfPayments, setTermOfPayments] = useState([]);
  const [customers, setCustomers] = useState([]);

  // Status options for multi-select filter
  const statusOptions = useMemo(() => [
    { id: 'PENDING PURCHASE ORDER', name: 'Pending' },
    { id: 'PROCESSING PURCHASE ORDER', name: 'Processing' },
    { id: 'COMPLETED PURCHASE ORDER', name: 'Complete' },
    { id: 'CANCELED PURCHASE ORDER', name: 'Canceled' },
    { id: 'INDIKASI PENGGANTI', name: 'Indikasi Pengganti' },
  ], []);

  useEffect(() => {
    const fetchTermOfPayments = async () => {
      try {
        const response = await termOfPaymentService.getAllTermOfPayments(1, 100, companyId);
        const data = response?.data?.data || response?.data || [];
        setTermOfPayments(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Failed to fetch term of payments:', error);
        setTermOfPayments([]);
      }
    };
    fetchTermOfPayments();
  }, [companyId]);

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        // Filter only customers that have purchase orders and belong to active company
        const response = await customerService.getAllCustomers(1, 9999, {
          hasPurchaseOrder: true,
          ...(companyId ? { companyId } : {}),
        });
        const data = response?.data?.data || response?.data || [];
        setCustomers(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Failed to fetch customers:', error);
        setCustomers([]);
      }
    };
    fetchCustomers();
  }, [companyId]);

  const customerOptions = useMemo(() => {
    const map = new Map();
    (orders || []).forEach((item) => {
      const id = item.customer?.id || item.customerId;
      const name = item.customer?.namaCustomer;
      if (id && name && !map.has(id)) {
        map.set(id, { id, namaCustomer: name });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === 'customer');
    const selectedValues = Array.isArray(activeFilter?.value) ? activeFilter.value : [];
    selectedValues.forEach((val) => {
      if (val && !map.has(val)) {
        const fallback = customers.find((c) => c.id === val);
        map.set(val, { id: val, namaCustomer: fallback?.namaCustomer || val });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.namaCustomer.localeCompare(b.namaCustomer)
    );
  }, [orders, columnFilters, customers]);

  const topOptions = useMemo(() => {
    const map = new Map();
    (orders || []).forEach((item) => {
      const id = item.termOfPayment?.id || item.termin_bayar_id;
      const kode = item.termOfPayment?.kode_top;
      if (id && kode && !map.has(id)) {
        map.set(id, { id, kode_top: kode });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === 'top');
    const selectedValues = Array.isArray(activeFilter?.value) ? activeFilter.value : [];
    selectedValues.forEach((val) => {
      if (val && !map.has(val)) {
        const fallback = termOfPayments.find((t) => t.id === val);
        map.set(val, { id: val, kode_top: fallback?.kode_top || val });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.kode_top.localeCompare(b.kode_top)
    );
  }, [orders, columnFilters, termOfPayments]);

  const dynamicStatusOptions = useMemo(() => {
    const map = new Map();
    (orders || []).forEach((item) => {
      const code = item.status?.status_code;
      const name = item.status?.status_name || code;
      if (code && !map.has(code)) {
        map.set(code, { id: code, name });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === 'status');
    const selectedValues = Array.isArray(activeFilter?.value) ? activeFilter.value : [];
    selectedValues.forEach((val) => {
      if (val && !map.has(val)) {
        const fallback = statusOptions.find((s) => s.id === val);
        map.set(val, { id: val, name: fallback?.name || val });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [orders, columnFilters, statusOptions]);

  const dynamicPoOptions = useMemo(() => {
    const map = new Map();
    (orders || []).forEach((item) => {
      const poNumber = item.po_number;
      if (poNumber && !map.has(poNumber)) {
        map.set(poNumber, { id: poNumber, name: poNumber });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === 'po_number');
    const selectedValues = Array.isArray(activeFilter?.value) ? activeFilter.value : [];
    selectedValues.forEach((val) => {
      if (val && !map.has(val)) {
        map.set(val, { id: val, name: val });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [orders, columnFilters]);

  const typeOptions = useMemo(
    () => [
      { id: 'MANUAL', name: 'MANUAL' },
      { id: 'AUTO', name: 'AUTO' },
    ],
    []
  );

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'select',
        size: 40,
        header: () => {
          const currentPageOrderIds = orders.map((order) => order.id).filter(Boolean);

          const isAllSelected =
            orders.length > 0 &&
            currentPageOrderIds.length > 0 &&
            currentPageOrderIds.every((id) => selectedOrders.includes(id));

          const isIndeterminate =
            currentPageOrderIds.some((id) => selectedOrders.includes(id)) &&
            !isAllSelected;

          return (
            <input
              type="checkbox"
              checked={isAllSelected}
              ref={(input) => { if (input) input.indeterminate = isIndeterminate; }}
              onChange={handleSelectAllInternalToggle}
              onClick={(e) => e.stopPropagation()}
              className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
          );
        },
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={selectedOrders.includes(row.original.id)}
            onChange={(e) => onSelectionChange?.(row.original.id, e.target.checked)}
            onClick={(e) => e.stopPropagation()}
            className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
          />
        ),
        enableSorting: false,
        enableColumnFilter: false,
      }),
      columnHelper.accessor('po_number', {
        id: 'po_number',
        size: 130,
        header: ({ column }) => (
          <div className="space-y-0.5" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">PO#</div>
            <AutocompleteCheckboxLimitTag
              options={dynamicPoOptions}
              value={column.getFilterValue() || []}
              onChange={(e) => {
                column.setFilterValue(e.target.value);
                setPage(1);
              }}
              placeholder="Filter..."
              limitTags={1}
              size="small"
              fetchOnClose
              className="w-full"
            />
          </div>
        ),
        cell: (info) => <span className="text-xs font-medium">{info.getValue() || '-'}</span>,
      }),
      columnHelper.accessor('customer.namaCustomer', {
        id: 'customer',
        size: 160,
        header: ({ column }) => (
          <div className="space-y-0.5" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">Customer</div>
            <AutocompleteCheckboxLimitTag
              options={customerOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => { column.setFilterValue(e.target.value); setPage(1); }}
              placeholder="All"
              displayKey="namaCustomer"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose
            />
          </div>
        ),
        cell: (info) => <span className="text-xs truncate">{info.row.original.customer?.namaCustomer || '-'}</span>,
      }),
      columnHelper.accessor('tanggal_masuk_po', {
        size: 110,
        header: ({ column }) => {
          const filterValue = column.getFilterValue() || { from: '', to: '' };
          return (
            <div className="space-y-0.5">
              <div className="font-medium text-xs">Tgl Masuk</div>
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
        cell: (info) => <span className="text-xs text-gray-600">{info.getValue() ? formatDate(info.getValue()) : '-'}</span>,
      }),
      columnHelper.accessor((row) => row.delivery_date || row.tanggal_batas_kirim, {
        id: 'delivery_date',
        size: 110,
        header: ({ column }) => {
          const filterValue = column.getFilterValue() || { from: '', to: '' };
          return (
            <div className="space-y-0.5">
              <div className="font-medium text-xs">Delivery</div>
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
        cell: (info) => <span className="text-xs text-gray-600">{info.getValue() ? formatDate(info.getValue()) : '-'}</span>,
      }),
      columnHelper.accessor('termOfPayment.kode_top', {
        id: 'top',
        size: 55,
        header: ({ column }) => (
          <div className="space-y-0.5 max-w-[120px]" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">TOP</div>
            <AutocompleteCheckboxLimitTag
              options={topOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => { column.setFilterValue(e.target.value); setPage(1); }}
              placeholder="All"
              displayKey="kode_top"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose
              sx={{ minWidth: '120px' }}
            />
          </div>
        ),
        cell: (info) => <span className="text-xs">{info.row.original.termOfPayment?.kode_top || '-'}</span>,
        enableColumnFilter: true,
      }),
      columnHelper.accessor('po_type', {
        id: 'po_type',
        size: 80,
        header: ({ column }) => (
          <div className="space-y-0.5 max-w-[120px]" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">Type</div>
            <AutocompleteCheckboxLimitTag
              options={typeOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => { column.setFilterValue(e.target.value); setPage(1); }}
              placeholder="All"
              displayKey="name"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose
              sx={{ minWidth: '100px' }}
            />
          </div>
        ),
        cell: (info) => {
          const type = info.getValue();
          return type ? <StatusBadge status={type} variant={type === 'MANUAL' ? 'primary' : 'info'} size="xs" dot /> : <span className="text-xs text-gray-500">-</span>;
        },
        enableSorting: false,
      }),
      columnHelper.accessor('status.status_name', {
        id: 'status',
        size: 85,
        header: ({ column }) => (
          <div className="space-y-0.5 max-w-[120px]" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">Status</div>
            <AutocompleteCheckboxLimitTag
              options={dynamicStatusOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => { column.setFilterValue(e.target.value); setPage(1); }}
              placeholder="All"
              displayKey="name"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose
              sx={{ minWidth: '120px' }}
            />
          </div>
        ),
        cell: (info) => {
          const s = info.getValue();
          return s ? <StatusBadge status={s} variant={resolveStatusVariant(s)} size="xs" dot /> : <span className="text-xs text-gray-500">-</span>;
        },
        enableSorting: false,
      }),
    ],
    [
      orders,
      selectedOrders,
      onSelectionChange,
      handleSelectAllInternalToggle,
      setPage,
      topOptions,
      customerOptions,
      dynamicStatusOptions,
    ]
  );

  const table = useReactTable({
    ...tableOptions,
    columns,
  });

  useImperativeHandle(ref, () => ({
    getOrders: () => orders || [],
    getFilters: () => {
      const state = table.getState();
      const filters = {};

      // Map column filters
      state.columnFilters.forEach((filter) => {
        filters[filter.id] = filter.value;
      });

      // Add global filter
      if (state.globalFilter) {
        filters.search = state.globalFilter;
      }

      // Convert using getQueryParams logic
      const { filters: mappedFilters } = getQueryParams({ filters });

      // Sertakan sorting tabel agar hasil export Excel berurutan sama dengan di sistem
      if (state.sorting?.length > 0) {
        mappedFilters.sortBy = state.sorting[0].id;
        mappedFilters.sortOrder = state.sorting[0].desc ? 'desc' : 'asc';
      }

      return mappedFilters;
    }
  }));

  const loading = isLoading || isFetching;

  return (
    <div className="space-y-2 flex-1 flex flex-col min-h-0">
      {(hasActiveFilters || hasSelectedOrders) && (
        <div className="flex justify-between items-center p-2 bg-blue-50 rounded border border-blue-100 shrink-0">
          {hasSelectedOrders ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-green-700">
                {selectedOrders.length} dipilih
              </span>
              {onBulkProcess && (
                <button
                  onClick={onBulkProcess}
                  disabled={isProcessing || isCancelling || isDeleting}
                  className={`inline-flex items-center px-2 py-1 text-xs text-white rounded ${isProcessing || isCancelling || isDeleting
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-green-600 hover:bg-green-700'
                    }`}
                >
                  {isProcessing ? (
                    <>
                      <svg className="animate-spin -ml-0.5 mr-1.5 h-3 w-3 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Memproses...
                    </>
                  ) : `Proses (${selectedOrders.length})`}
                </button>
              )}
              {onBulkCancel && (
                <button
                  onClick={onBulkCancel}
                  disabled={isProcessing || isCancelling || isDeleting}
                  className={`inline-flex items-center px-2 py-1 text-xs text-white rounded ${isProcessing || isCancelling || isDeleting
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
                      <XCircleIcon className="h-3 w-3 mr-1" />
                      Cancel
                    </>
                  )}
                </button>
              )}
              {onBulkDelete && (
                <button
                  onClick={onBulkDelete}
                  disabled={isProcessing || isCancelling || isDeleting}
                  className={`inline-flex items-center px-2 py-1 text-xs text-white rounded ${isProcessing || isCancelling || isDeleting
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
                      <TrashIcon className="h-3 w-3 mr-1" />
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
              className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors"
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
        loadingMessage="Memuat data..."
        emptyMessage="Tidak ada data."
        emptyFilteredMessage="Tidak ada data sesuai filter."
        wrapperClassName="overflow-x-auto overflow-y-auto flex-1 min-h-0"
        tableClassName="min-w-full bg-white border border-gray-200 text-xs table-fixed"
        headerRowClassName="bg-gray-50"
        headerCellClassName="px-1.5 py-1 text-left text-xs text-gray-500 uppercase tracking-wider"
        bodyClassName="bg-white divide-y divide-gray-100"
        rowClassName="hover:bg-gray-50 h-7"
        getRowClassName={({ row }) => {
          const isSelected = selectedOrderId === row.original.id;
          const isChecked = selectedOrders.includes(row.original.id);
          if (isSelected) return 'bg-blue-200 border-l-4 border-blue-600 font-medium text-gray-900';
          if (isChecked) return 'bg-emerald-100 border-l-2 border-emerald-500 text-gray-900';
          return undefined;
        }}
        cellClassName="px-1.5 py-0.5 whitespace-nowrap text-xs text-gray-900"
        emptyCellClassName="px-1.5 py-0.5 text-center text-gray-500"
        onRowClick={onViewDetail}
        selectedRowId={selectedOrderId}
        footerRowClassName={`bg-gray-100 font-bold sticky bottom-0 border-t border-gray-300 ${(pagination?.totalItems || 0) > 0 ? 'z-10' : 'z-0'}`}
        footerCellClassName="px-1.5 py-1 text-xs border-t border-gray-300"
        footerContent={
          <tr>
            {table.getVisibleLeafColumns().map((column) => (
              <td key={column.id} className="px-1.5 py-1 text-xs border-t border-gray-300 border-r border-gray-200 last:border-r-0">
                <TableFooterCell column={column} table={table} />
              </td>
            ))}
          </tr>
        }
      />


    </div>
  );
});

PurchaseOrderTableServerSide.displayName = 'PurchaseOrderTableServerSide';

export default PurchaseOrderTableServerSide;
