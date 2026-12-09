import React, { useMemo, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { createColumnHelper, useReactTable } from '@tanstack/react-table';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { PencilIcon, TrashIcon, TruckIcon, PrinterIcon, XCircleIcon, DocumentDuplicateIcon } from '@heroicons/react/24/outline';
import { StatusBadge } from '../ui/Badge';
import AutocompleteCheckboxLimitTag from '../common/AutocompleteCheckboxLimitTag';
import { ConfirmationDialog } from '../ui/ConfirmationDialog';
import PdfPreviewModal from '../common/PdfPreviewModal';
import DateFilter from '../common/DateFilter';
import TextColumnFilter from '../common/TextColumnFilter';
import { useSuratJalanQuery } from '../../hooks/useSuratJalanQuery';
import { useServerSideTable } from '../../hooks/useServerSideTable';
import { DataTable, TableFooterCell } from '../table';
import { formatDate } from '../../utils/formatUtils';
import authService from '../../services/authService';
import suratJalanService from '../../services/suratJalanService';
import toastService from '../../services/toastService';


const columnHelper = createColumnHelper();

const resolveStatusVariant = (status) => {
  const value = typeof status === 'string' ? status.toLowerCase() : '';

  if (!value) {
    return 'secondary';
  }

  if (value.includes('delivered') || value.includes('completed')) {
    return 'success';
  }

  if (value.includes('cancelled') || value.includes('failed')) {
    return 'danger';
  }

  if (value.includes('ready') || value.includes('ship')) {
    return 'primary';
  }

  if (value.includes('draft') || value.includes('pending')) {
    return 'secondary';
  }

  return 'default';
};

const isCancelAllowed = (suratJalan) => {
  if (!suratJalan?.status) {
    return true; // Allow cancel if no status
  }

  const normalize = (value) => {
    if (!value) return '';
    return value.toString().trim().toLowerCase().replace(/_/g, ' ');
  };

  const normalizedCode = normalize(suratJalan.status.status_code);
  // Cancel NOT allowed for already cancelled or delivered status
  return !normalizedCode.includes('cancelled') && !normalizedCode.includes('delivered');
};

const SuratJalanTableServerSide = forwardRef(({
  onDelete,
  onCancel,
  cancelLoading = false,
  selectedSuratJalan = [],
  onSelectSuratJalan,
  onSelectAllSuratJalan,
  onProcessSelected,
  onUnprocessSelected,
  isProcessing = false,
  isUnprocessing = false,
  hasSelectedSuratJalan = false,
  onRowClick,
  selectedSuratJalanId,
  onBulkEditNoSuratJalan,
}, ref) => {
  const queryClient = useQueryClient();
  const [isPrinting, setIsPrinting] = useState(false);
  const [unprocessDialog, setUnprocessDialog] = useState({
    show: false,
    item: null,
    loading: false,
  });

  // PDF Preview states
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [previewHtmlContent, setPreviewHtmlContent] = useState(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewFileName, setPreviewFileName] = useState('document.pdf');

  const companyId = authService.getCompanyData()?.id;

  const [poSearch, setPoSearch] = useState('');
  const [deliverSearch, setDeliverSearch] = useState('');

  // Add queries for autocomplete options
  const { data: poOptions = [] } = useQuery({
    queryKey: ['surat-jalan-po-options', companyId, poSearch],
    queryFn: async () => {
      const res = await suratJalanService.getUniqueValues('po_number', poSearch, companyId);
      return (res?.data || []).map(val => ({ id: val, name: val }));
    },
    staleTime: 5 * 60 * 1000,
    keepPreviousData: true,
    enabled: !!companyId,
  });

  const { data: deliverOptions = [] } = useQuery({
    queryKey: ['surat-jalan-deliver-options', companyId, deliverSearch],
    queryFn: async () => {
      const res = await suratJalanService.getUniqueValues('deliver_to', deliverSearch, companyId);
      return (res?.data || []).map(val => ({ id: val, name: val }));
    },
    staleTime: 5 * 60 * 1000,
    keepPreviousData: true,
    enabled: !!companyId,
  });

  const getQueryParams = useCallback(({ filters, ...rest }) => {
    const mappedFilters = { ...filters };

    if (companyId) {
      mappedFilters.companyId = companyId;
    }

    // Handle date range filters for tanggal_surat_jalan
    if (mappedFilters.tanggal_surat_jalan && typeof mappedFilters.tanggal_surat_jalan === 'object') {
      if (mappedFilters.tanggal_surat_jalan.from) {
        mappedFilters.tanggal_surat_jalan_from = mappedFilters.tanggal_surat_jalan.from;
      }
      if (mappedFilters.tanggal_surat_jalan.to) {
        mappedFilters.tanggal_surat_jalan_to = mappedFilters.tanggal_surat_jalan.to;
      }
      delete mappedFilters.tanggal_surat_jalan;
    }

    if (mappedFilters.is_printed !== undefined && mappedFilters.is_printed !== null) {
      if (Array.isArray(mappedFilters.is_printed)) {
        if (mappedFilters.is_printed.length === 1) {
          mappedFilters.is_printed = mappedFilters.is_printed[0] === 'true';
        } else {
          delete mappedFilters.is_printed;
        }
      } else if (typeof mappedFilters.is_printed === 'string' && mappedFilters.is_printed !== '') {
        mappedFilters.is_printed = mappedFilters.is_printed === 'true';
      }
    }

    return {
      ...rest,
      filters: mappedFilters,
    };
  }, [companyId]);

  const todayStr = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const initialColumnFilters = useMemo(() => [
    {
      id: 'tanggal_surat_jalan',
      value: { from: todayStr, to: todayStr },
    },
  ], [todayStr]);

  const {
    data: suratJalan,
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
    queryHook: useSuratJalanQuery,
    selectData: (response) => response?.suratJalan ?? [],
    selectPagination: (response) => response?.pagination,
    initialLimit: 9999,
    initialPage: 1,
    initialColumnFilters,
    getQueryParams,
    columnFilterDebounceMs: 0,
    storageKey: 'surat-jalan',
  });

  // Handle checkbox click
  const handleCheckboxChange = useCallback((item) => {
    onSelectSuratJalan && onSelectSuratJalan(item);
  }, [onSelectSuratJalan]);

  // Handle unprocess confirmation
  const handleUnprocessConfirm = useCallback(async () => {
    if (!unprocessDialog.item) return;

    setUnprocessDialog(prev => ({ ...prev, loading: true }));
    try {
      const response = await suratJalanService.unprocessSuratJalan([unprocessDialog.item.id]);

      if (response?.success === false) {
        toastService.error(response?.message || 'Gagal unprocess surat jalan');
        return;
      }

      toastService.success(response?.data?.message || 'Surat jalan berhasil di-unprocess');

      // Close dialog
      setUnprocessDialog({ show: false, item: null, loading: false });

      // Refresh data
      await queryClient.invalidateQueries({ queryKey: ['surat-jalan'] });
      await queryClient.invalidateQueries({ queryKey: ['checklist-surat-jalan'] });
    } catch (err) {
      const message = err?.response?.data?.error?.message || err?.message || 'Gagal unprocess surat jalan';
      toastService.error(message);
    } finally {
      setUnprocessDialog(prev => ({ ...prev, loading: false }));
    }
  }, [unprocessDialog.item, queryClient]);

  const handleUnprocessCancel = useCallback(() => {
    setUnprocessDialog({ show: false, item: null, loading: false });
  }, []);

  const getSelectedIdsInTableOrder = useCallback(() => {
    const selectedIds = selectedSuratJalan.map(item => typeof item === 'string' ? item : item?.id).filter(Boolean);
    const selectedIdSet = new Set(selectedIds);
    const renderedIds = (suratJalan || []).map(item => item?.id).filter(Boolean);

    return [
      ...renderedIds.filter(id => selectedIdSet.has(id)),
      ...selectedIds.filter(id => !renderedIds.includes(id)),
    ];
  }, [selectedSuratJalan, suratJalan]);

  const handleBulkPrint = async () => {
    try {
      if (!selectedSuratJalan || selectedSuratJalan.length === 0) {
        toastService.error('Tidak ada surat jalan yang dipilih');
        return;
      }

      const companyData = authService.getCompanyData();
      if (!companyData || !companyData.id) {
        toastService.error('Company ID tidak ditemukan. Silakan login ulang.');
        return;
      }

      const ids = getSelectedIdsInTableOrder();
      if (ids.length === 0) {
        toastService.error('Tidak ada surat jalan valid yang dipilih');
        return;
      }

      setIsPrinting(true);
      toastService.info(`Generating bulk print for ${ids.length} items...`);

      // Call bulk export endpoint
      const html = await suratJalanService.exportSuratJalanBulk(ids, companyData.id);

      // Open preview modal with HTML content
      setPreviewHtmlContent(html);
      setPreviewTitle(`Surat Jalan Preview (${ids.length} dokumen)`);
      setPreviewFileName(`surat-jalan-bulk-${Date.now()}.pdf`);
      setPdfPreviewOpen(true);

      toastService.success('Bulk print generated successfully');
    } catch (error) {
      console.error('Error bulk printing surat jalan:', error);
      toastService.error(error.message || 'Gagal mencetak surat jalan');
    } finally {
      setIsPrinting(false);
    }
  };

  const handleBulkPrintPaket = async () => {
    try {
      if (!selectedSuratJalan || selectedSuratJalan.length === 0) {
        toastService.error('Tidak ada surat jalan yang dipilih');
        return;
      }

      if (selectedSuratJalan.length > 50) {
        const confirm = window.confirm(
          `Anda memilih ${selectedSuratJalan.length} item untuk Print Paket (±${selectedSuratJalan.length * 5} halaman). \nBrowser mungkin akan mengalami lag/hang saat merender preview. \n\nLanjutkan?`
        );
        if (!confirm) return;
      }

      const companyData = authService.getCompanyData();
      if (!companyData || !companyData.id) {
        toastService.error('Company ID tidak ditemukan. Silakan login ulang.');
        return;
      }

      const ids = getSelectedIdsInTableOrder();
      if (ids.length === 0) {
        toastService.error('Tidak ada surat jalan valid yang dipilih');
        return;
      }

      setIsPrinting(true);
      toastService.info(`Generating bulk paket print for ${ids.length} items...`);

      // Call bulk export paket endpoint
      const html = await suratJalanService.exportSuratJalanPaketBulk(ids, companyData.id);

      // Open preview modal with HTML content
      setPreviewHtmlContent(html);
      setPreviewTitle(`Surat Jalan Paket Preview (${ids.length} dokumen)`);
      setPreviewFileName(`surat-jalan-paket-bulk-${Date.now()}.pdf`);
      setPdfPreviewOpen(true);

      toastService.success('Bulk paket print generated successfully');
    } catch (error) {
      console.error('Error bulk printing surat jalan paket:', error);
      toastService.error(error.message || 'Gagal mencetak paket');
    } finally {
      setIsPrinting(false);
    }
  };

  const dynamicNoSuratJalanOptions = useMemo(() => {
    const map = new Map();
    (suratJalan || []).forEach((item) => {
      const sjNumber = item.no_surat_jalan;
      if (sjNumber && !map.has(sjNumber)) {
        map.set(sjNumber, { id: sjNumber, name: sjNumber });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === 'no_surat_jalan');
    const selectedValues = Array.isArray(activeFilter?.value) ? activeFilter.value : [];
    selectedValues.forEach((val) => {
      if (val && !map.has(val)) {
        map.set(val, { id: val, name: val });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [suratJalan, columnFilters]);

  const dynamicPoOptions = useMemo(() => {
    const map = new Map();
    (suratJalan || []).forEach((item) => {
      const poNumber = item.purchaseOrder?.po_number || item.po_number;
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
  }, [suratJalan, columnFilters]);

  const dynamicDeliverOptions = useMemo(() => {
    const map = new Map();
    (suratJalan || []).forEach((item) => {
      const deliver = item.deliver_to;
      if (deliver && !map.has(deliver)) {
        map.set(deliver, { id: deliver, name: deliver });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === 'deliver_to');
    const selectedValues = Array.isArray(activeFilter?.value) ? activeFilter.value : [];
    selectedValues.forEach((val) => {
      if (val && !map.has(val)) {
        map.set(val, { id: val, name: val });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [suratJalan, columnFilters]);

  const statusOptions = useMemo(
    () => [
      { id: 'DRAFT SURAT JALAN', name: 'Draft' },
      { id: 'READY TO SHIP SURAT JALAN', name: 'Ready To Ship' },
      { id: 'DELIVERED SURAT JALAN', name: 'Delivered' },
    ],
    []
  );

  const printOptions = useMemo(
    () => [
      { id: 'true', name: 'Sudah Print' },
      { id: 'false', name: 'Belum Print' },
    ],
    []
  );

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'select',
        header: () => {
          const selectedIds = selectedSuratJalan.map(item => typeof item === 'string' ? item : item?.id);
          // All items are now selectable (including processed ones for unprocess)
          const selectableItems = suratJalan.filter(item => item?.id);
          const selectableIds = selectableItems.map(item => item?.id).filter(Boolean);
          const isAllSelected =
            selectableItems.length > 0 && selectableIds.every(id => selectedIds.includes(id));
          const isIndeterminate =
            selectedIds.length > 0 && !isAllSelected && selectableIds.some(id => selectedIds.includes(id));

          return (
            <input
              type="checkbox"
              checked={isAllSelected}
              ref={(input) => {
                if (input) input.indeterminate = isIndeterminate;
              }}
              onChange={() => onSelectAllSuratJalan && onSelectAllSuratJalan(selectableItems)}
              disabled={selectableItems.length === 0}
              className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50 disabled:cursor-not-allowed"
            />
          );
        },
        cell: ({ row }) => {
          const selectedIds = selectedSuratJalan.map(item => typeof item === 'string' ? item : item?.id);
          const isInSelection = selectedIds.includes(row.original.id);
          // Only check if it is in user selection
          const isChecked = isInSelection;
          return (
            <input
              type="checkbox"
              checked={isChecked}
              onChange={() => handleCheckboxChange(row.original)}
              className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
              title="Pilih surat jalan"
            />
          );
        },
        enableSorting: false,
        enableColumnFilter: false,
      }),
      columnHelper.accessor('tanggal_surat_jalan', {
        header: ({ column }) => {
          const filterValue = column.getFilterValue() || { from: '', to: '' };
          return (
            <div className="space-y-1">
              <div className="font-medium text-xs">Tanggal</div>
              <div className="flex flex-col gap-1">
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
        cell: (info) => {
          const val = info.row.original.purchaseOrder?.packing?.tanggal_packing || info.getValue();
          return <span className="font-medium">{val ? formatDate(val) : '-'}</span>;
        },
      }),
      columnHelper.accessor('no_surat_jalan', {
        id: 'no_surat_jalan',
        sortDescFirst: false,
        header: ({ column }) => (
          <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">No Surat Jalan</div>
            <AutocompleteCheckboxLimitTag
              options={dynamicNoSuratJalanOptions}
              value={column.getFilterValue() || []}
              onChange={(e) => {
                column.setFilterValue(e.target.value);
                setPage(1);
              }}
              placeholder="Filter..."
              limitTags={1}
              size="small"
              fetchOnClose={true}
              className="w-full"
            />
          </div>
        ),
        cell: (info) => <span className="font-medium">{info.getValue() || 'N/A'}</span>,
      }),
      columnHelper.accessor('purchaseOrder.po_number', {
        id: 'po_number',
        header: ({ column }) => (
          <div className="space-y-1">
            <div className="font-medium text-xs">No PO</div>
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
              fetchOnClose={true}
              className="w-full"
            />
          </div>
        ),
        cell: (info) => <span className="font-medium">{info.getValue() || 'N/A'}</span>,
        enableColumnFilter: false,
      }),
      columnHelper.accessor('deliver_to', {
        header: ({ column }) => (
          <div className="space-y-1">
            <div className="font-medium text-xs">Deliver</div>
            <AutocompleteCheckboxLimitTag
              options={dynamicDeliverOptions}
              value={column.getFilterValue() || []}
              onChange={(e) => {
                column.setFilterValue(e.target.value);
                setPage(1);
              }}
              placeholder="Filter..."
              limitTags={1}
              size="small"
              fetchOnClose={true}
              className="w-full"
            />
          </div>
        ),
        cell: (info) => info.getValue() || 'N/A',
      }),

      columnHelper.accessor('status', {
        id: 'status_code',
        header: ({ column }) => (
          <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">Status</div>
            <AutocompleteCheckboxLimitTag
              options={statusOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => {
                column.setFilterValue(e.target.value);
                setPage(1);
              }}
              placeholder="Semua"
              displayKey="name"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose={true}
              className="w-full"
            />
          </div>
        ),
        cell: ({ row }) => {
          const statusObj = row.original?.status;
          const statusText = statusObj?.status_name || statusObj?.status_code || 'Draft';
          return (
            <StatusBadge
              status={statusText}
              variant={resolveStatusVariant(statusObj?.status_code || statusText)}
              size="sm"
              dot
            />
          );
        },
        enableColumnFilter: false,
      }),

      columnHelper.accessor('is_printed', {
        header: ({ column }) => (
          <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">Print</div>
            <AutocompleteCheckboxLimitTag
              options={printOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => {
                column.setFilterValue(e.target.value);
                setPage(1);
              }}
              placeholder="Semua"
              displayKey="name"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose={true}
              className="w-full"
            />
          </div>
        ),
        cell: (info) => (
          <StatusBadge
            status={info.getValue() ? 'Sudah Print' : 'Belum Print'}
            variant={info.getValue() ? 'success' : 'secondary'}
            size="sm"
            dot
          />
        ),
        enableColumnFilter: false,
      }),
      columnHelper.display({
        id: 'actions',
        header: 'Action',
        cell: ({ row }) => {
          const suratJalanItem = row.original;
          const cancelAllowed = isCancelAllowed(suratJalanItem);

          return (
            <div className="flex space-x-1">
              {cancelAllowed && onCancel && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancel(suratJalanItem.id, suratJalanItem.no_surat_jalan);
                  }}
                  disabled={cancelLoading}
                  className="text-orange-600 hover:text-orange-900 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Cancel (Batalkan SJ, PO, Invoice, Packing)"
                >
                  <XCircleIcon className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(suratJalanItem.id);
                }}
                className="text-red-600 hover:text-red-900"
                title="Delete"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          );
        },
        enableSorting: false,
      }),
    ],
    [
      suratJalan,
      selectedSuratJalan,
      onSelectSuratJalan,
      onSelectAllSuratJalan,
      handleCheckboxChange,
      onDelete,
      onCancel,
      cancelLoading,
      setPage,
      dynamicPoOptions,
      dynamicDeliverOptions,
    ]
  );

  const table = useReactTable({
    ...tableOptions,
    columns,
  });

  useImperativeHandle(ref, () => ({
    getFilters: () => {
      const columnFilters = table?.getState()?.columnFilters || [];
      const filters = {};
      columnFilters.forEach((filter) => {
        filters[filter.id] = filter.value;
      });
      // Sertakan sorting tabel agar hasil export Excel berurutan sama dengan di sistem
      const sorting = table?.getState()?.sorting || [];
      if (sorting.length > 0) {
        filters.sortBy = sorting[0].id;
        filters.sortOrder = sorting[0].desc ? 'desc' : 'asc';
      }
      return filters;
    },
  }));

  const loading = isLoading || isFetching;

  return (
    <div className="space-y-2 flex-1 flex flex-col min-h-0">
      {(hasActiveFilters || hasSelectedSuratJalan) && (
        <div className="flex justify-between items-center p-2 bg-blue-50 rounded border border-blue-100 shrink-0">
          {hasSelectedSuratJalan ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-blue-700">{selectedSuratJalan.length} dipilih</span>
              {/* Show Edit No SJ / Bulan button when there is selection */}
              {selectedSuratJalan.length > 0 && onBulkEditNoSuratJalan && (
                <button
                  onClick={() => onBulkEditNoSuratJalan(selectedSuratJalan)}
                  className="inline-flex items-center px-2 py-1 text-xs bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50"
                  title="Ganti Bulan / Edit Nomor Surat Jalan (Bulk)"
                >
                  <PencilIcon className="h-3 w-3 mr-1" />
                  Edit No. SJ
                </button>
              )}
              {/* Show Proses button when there is selection */}
              {selectedSuratJalan.length > 0 && (
                <button onClick={onProcessSelected} disabled={isProcessing} className="inline-flex items-center px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">
                  <TruckIcon className="h-3 w-3 mr-1" />{isProcessing ? '...' : 'Proses'}
                </button>
              )}
              {/* Show Unprocess button only for processed items */}
              {selectedSuratJalan.some(item => item?.checklistSuratJalanId) && onUnprocessSelected && (
                <button onClick={onUnprocessSelected} disabled={isUnprocessing} className="inline-flex items-center px-2 py-1 text-xs bg-orange-600 text-white rounded hover:bg-orange-700 disabled:opacity-50">
                  <XCircleIcon className="h-3 w-3 mr-1" />{isUnprocessing ? '...' : 'Unprocess'}
                </button>
              )}
              <button onClick={handleBulkPrint} disabled={isPrinting} className="inline-flex items-center px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50" title="Print Surat Jalan (Simple)">
                <PrinterIcon className="h-3 w-3 mr-1" />{isPrinting ? '...' : 'Print SJ'}
              </button>
              <button onClick={handleBulkPrintPaket} disabled={isPrinting} className="inline-flex items-center px-2 py-1 text-xs bg-teal-600 text-white rounded hover:bg-teal-700 disabled:opacity-50" title="Print Paket (Invoice + SJ + PO)">
                <DocumentDuplicateIcon className="h-3 w-3 mr-1" />{isPrinting ? '...' : 'Print Paket'}
              </button>
            </div>
          ) : <div />}
          {hasActiveFilters && (
            <button onClick={resetFilters} className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors">Reset Filter</button>
          )}
        </div>
      )}

      <DataTable
        table={table}
        isLoading={loading}
        error={error}
        hasActiveFilters={hasActiveFilters}
        loadingMessage="Memuat..."
        emptyMessage="Tidak ada data"
        emptyFilteredMessage="Tidak ada data sesuai filter"
        tableClassName="min-w-full bg-white border border-gray-200 text-xs table-fixed"
        headerRowClassName="bg-gray-50"
        wrapperClassName="overflow-x-auto overflow-y-auto flex-1 min-h-0"
        headerCellClassName="px-1.5 py-1 text-left text-xs text-gray-500 uppercase tracking-wider"
        bodyClassName="bg-white divide-y divide-gray-100"
        rowClassName="hover:bg-gray-50 cursor-pointer h-7"
        getRowClassName={({ row }) => {
          const isSelected = selectedSuratJalanId === row.original.id;
          const selectedIds = selectedSuratJalan.map(item => typeof item === 'string' ? item : item?.id);
          const isChecked = selectedIds.includes(row.original.id);
          if (isSelected) return 'bg-blue-200 border-l-4 border-blue-600 font-medium text-gray-900';
          if (isChecked) return 'bg-emerald-100 border-l-2 border-emerald-500 text-gray-900';
          return undefined;
        }}
        onRowClick={onRowClick}
        selectedRowId={selectedSuratJalanId}
        cellClassName="px-1.5 py-0.5 whitespace-nowrap text-xs text-gray-900"
        emptyCellClassName="px-1.5 py-0.5 text-center text-gray-500"
        footerRowClassName={`bg-gray-200 font-bold sticky bottom-0 ${(pagination?.totalItems || 0) > 0 ? 'z-10' : 'z-0'}`}
        footerContent={
          <tr>
            {table.getVisibleLeafColumns().map((column) => (
              <td
                key={column.id}
                className="px-1.5 py-1 text-xs border-t border-gray-300 text-center"
              >
                <TableFooterCell column={column} table={table} />
              </td>
            ))}
          </tr>
        }
      />



      {/* Unprocess Confirmation Dialog */}
      <ConfirmationDialog
        show={unprocessDialog.show}
        onClose={handleUnprocessCancel}
        onConfirm={handleUnprocessConfirm}
        title="Unprocess Surat Jalan"
        message={`Apakah Anda yakin ingin menghapus surat jalan "${unprocessDialog.item?.no_surat_jalan || ''}" dari checklist?\n\nStok akan dikembalikan.`}
        confirmText="Unprocess"
        cancelText="Batal"
        type="warning"
        loading={unprocessDialog.loading}
      />

      {/* PDF Preview Modal */}
      <PdfPreviewModal
        isOpen={pdfPreviewOpen}
        onClose={() => {
          setPdfPreviewOpen(false);
          setPreviewHtmlContent(null);
        }}
        htmlContent={previewHtmlContent}
        title={previewTitle}
        fileName={previewFileName}
      />
    </div>
  );
});

SuratJalanTableServerSide.displayName = 'SuratJalanTableServerSide';

export default SuratJalanTableServerSide;
