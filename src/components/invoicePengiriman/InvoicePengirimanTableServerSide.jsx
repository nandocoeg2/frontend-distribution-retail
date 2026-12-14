import React, { useMemo, useState, useEffect, useCallback } from "react";
import { createColumnHelper, useReactTable } from "@tanstack/react-table";
import {
  TrashIcon,
  PrinterIcon,
  ArrowDownTrayIcon,
  EyeIcon,
  DocumentDuplicateIcon,
} from "@heroicons/react/24/outline";
import { StatusBadge } from "../ui/Badge";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
} from "../../utils/formatUtils";
import { useInvoicePengirimanQuery } from "../../hooks/useInvoicePengirimanQuery";
import { useServerSideTable } from "../../hooks/useServerSideTable";
import { DataTable, TableFooterCell } from "../table";
import invoicePengirimanService from "../../services/invoicePengirimanService";
import customerService from "../../services/customerService";
import AutocompleteCheckboxLimitTag from "../common/AutocompleteCheckboxLimitTag";
import PdfPreviewModal from "../common/PdfPreviewModal";
import toastService from "../../services/toastService";
import authService from "../../services/authService";
import DateFilter from "../common/DateFilter";
import TextColumnFilter from "../common/TextColumnFilter";
import RangeColumnFilter from "../common/RangeColumnFilter";

const columnHelper = createColumnHelper();

const getStatusVariant = (status) => {
  const value = (
    status?.status_name ||
    status?.status_code ||
    ""
  ).toLowerCase();
  if (
    value.includes("paid") ||
    value.includes("completed") ||
    value.includes("sudah") ||
    value.includes("terkirim")
  )
    return "success";
  if (value.includes("cancelled") || value.includes("failed")) return "danger";
  if (value.includes("overdue")) return "danger";
  if (value.includes("pending")) return "secondary";
  return "default";
};

// Status options for invoice pengiriman (use full status_code from database)
const STATUS_OPTIONS = [
  { id: "PENDING INVOICE", name: "Pending" },
  { id: "TERKIRIM INVOICE PENGIRIMAN", name: "Terkirim" },
  { id: "CANCELLED INVOICE", name: "Cancelled" },
];

const InvoicePengirimanTableServerSide = ({
  onBulkDelete,
  selectedInvoices = [],
  onSelectInvoice,
  onSelectAllInvoices,
  hasSelectedInvoices = false,
  onViewDetail,
  selectedInvoiceId,
  onExportExcel,
  exportLoading = false,
  onPreviewExcel,
  previewLoading = false,
}) => {
  const [isPrinting, setIsPrinting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [customers, setCustomers] = useState([]);

  // PDF Preview states
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [previewHtmlContent, setPreviewHtmlContent] = useState(null);
  const [previewTitle, setPreviewTitle] = useState("");
  const [previewFileName, setPreviewFileName] = useState("document.pdf");

  // Fetch customers for autocomplete filter
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await customerService.getAllCustomers(1, 100, {
          hasInvoicePengiriman: true,
        });
        const data = response?.data?.data || response?.data || [];
        setCustomers(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Failed to fetch customers:", error);
        setCustomers([]);
      }
    };
    fetchCustomers();
  }, []);

  const handleBulkPrintInvoice = async () => {
    if (!selectedInvoices || selectedInvoices.length === 0) {
      toastService.error("Tidak ada invoice yang dipilih");
      return;
    }

    setIsPrinting(true);
    try {
      toastService.info(`Memproses ${selectedInvoices.length} invoice...`);

      // Call backend API to get bulk HTML
      const html =
        await invoicePengirimanService.exportInvoicePengirimanBulk(
          selectedInvoices,
        );

      // Open preview modal with HTML content
      setPreviewHtmlContent(html);
      setPreviewTitle(
        `Invoice Pengiriman Preview (${selectedInvoices.length} dokumen)`,
      );
      setPreviewFileName(`invoice-pengiriman-bulk-${Date.now()}.pdf`);
      setPdfPreviewOpen(true);

      toastService.success(
        `Berhasil memproses ${selectedInvoices.length} invoice.`,
      );
    } catch (error) {
      console.error("Error in bulk print:", error);
      toastService.error(error.message || "Gagal mencetak invoice");
    } finally {
      setIsPrinting(false);
    }
  };



  const handleBulkDeleteInvoice = async () => {
    if (!selectedInvoices || selectedInvoices.length === 0) {
      toastService.error("Tidak ada invoice yang dipilih");
      return;
    }

    setIsDeleting(true);
    try {
      const result =
        await invoicePengirimanService.bulkDeleteInvoicePengiriman(
          selectedInvoices,
        );

      if (result?.success) {
        const { deletedCount, failedIds } = result.data || {};
        const failedIdList = Array.isArray(failedIds) ? failedIds : [];
        const deletedIds = selectedInvoices.filter(
          (invoiceId) => !failedIdList.includes(invoiceId),
        );

        if (failedIds && failedIds.length > 0) {
          toastService.warning(
            `Berhasil menghapus ${deletedCount} invoice. ${failedIds.length} gagal dihapus.`,
          );
        } else {
          toastService.success(`Berhasil menghapus ${deletedCount} invoice.`);
        }

        if (onBulkDelete) {
          await onBulkDelete({ deletedIds, failedIds: failedIdList });
        }
      } else {
        toastService.error("Gagal menghapus invoice");
      }
    } catch (error) {
      console.error("Error in bulk delete:", error);
      toastService.error(
        error?.response?.data?.error?.message ||
          error.message ||
          "Gagal menghapus invoice",
      );
    } finally {
      setIsDeleting(false);
    }
  };
  const globalFilterConfig = useMemo(
    () => ({
      enabled: true,
      initialValue: "",
      debounceMs: 500,
    }),
    [],
  );

  // Map frontend filter keys to backend parameters
  const getQueryParams = useMemo(
    () =>
      ({ filters, ...rest }) => {
        const companyId = authService.getCompanyData()?.id;
        const mappedFilters = { ...filters };

        if (companyId) {
          mappedFilters.companyId = companyId;
        }

        // Handle customer filter (array of IDs)
        if (mappedFilters.customerIds) {
          if (
            Array.isArray(mappedFilters.customerIds) &&
            mappedFilters.customerIds.length > 0
          ) {
            // Keep as customerIds
          } else {
            delete mappedFilters.customerIds;
          }
        }

        // Handle status filter (array of codes)
        if (mappedFilters.status_codes) {
          if (
            Array.isArray(mappedFilters.status_codes) &&
            mappedFilters.status_codes.length > 0
          ) {
            // Keep as status_codes
          } else {
            delete mappedFilters.status_codes;
          }
        }

        // Handle no_lpb filter
        if (mappedFilters.no_lpb) {
          if (Array.isArray(mappedFilters.no_lpb)) {
            if (mappedFilters.no_lpb.length === 1) {
              mappedFilters.no_lpb = mappedFilters.no_lpb[0];
            } else {
              delete mappedFilters.no_lpb;
            }
          }
        }

        // Handle tanggal date range filter
        if (mappedFilters.tanggal && typeof mappedFilters.tanggal === 'object') {
          if (mappedFilters.tanggal.from) {
            mappedFilters.tanggal_start = mappedFilters.tanggal.from;
          }
          if (mappedFilters.tanggal.to) {
            mappedFilters.tanggal_end = mappedFilters.tanggal.to;
          }
          delete mappedFilters.tanggal;
        }

        // Handle Tgl Exp PO date range filter
        if (mappedFilters.tanggal_expired) {
          const { from, to } = mappedFilters.tanggal_expired;
          if (from) mappedFilters.delivery_date_start = from;
          if (to) mappedFilters.delivery_date_end = to;
          delete mappedFilters.tanggal_expired;
        }

        return {
          ...rest,
          filters: mappedFilters,
        };
      },
    [],
  );

  // Stabilize selectData to prevent unnecessary useMemo recomputation in useServerSideTable
  const selectData = useCallback(
    (response) => response?.invoicePengiriman ?? [],
    [],
  );

  const selectPagination = useCallback((response) => response?.pagination, []);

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
    queryHook: useInvoicePengirimanQuery,
    selectData,
    selectPagination,
    initialLimit: 9999,
    initialPage: 1,
    globalFilter: globalFilterConfig,
    initialColumnFilters,
    getQueryParams,
    columnFilterDebounceMs: 0,
    storageKey: 'invoice-pengiriman',
  });

  const customerOptions = useMemo(() => {
    const map = new Map();
    (invoices || []).forEach((item) => {
      const id = item.purchaseOrder?.customer?.id || item.customerId;
      const name = item.purchaseOrder?.customer?.namaCustomer;
      if (id && name && !map.has(id)) {
        map.set(id, { id, namaCustomer: name });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === "customerIds");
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
  }, [invoices, columnFilters, customers]);

  const statusOptions = useMemo(() => {
    const map = new Map();
    (invoices || []).forEach((item) => {
      const statusObj = item.status || item.statusPembayaran;
      const code = statusObj?.status_code;
      const name = statusObj?.status_name || code;
      if (code && !map.has(code)) {
        map.set(code, { id: code, name });
      }
    });

    const activeFilter = columnFilters.find((f) => f.id === "status_codes");
    const selectedValues = Array.isArray(activeFilter?.value) ? activeFilter.value : [];
    selectedValues.forEach((val) => {
      if (val && !map.has(val)) {
        const fallback = STATUS_OPTIONS.find((s) => s.id === val);
        map.set(val, { id: val, name: fallback?.name || val });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [invoices, columnFilters]);

  const lpbOptions = useMemo(
    () => [
      { id: 'true', name: 'Ada LPB' },
      { id: 'false', name: 'Tidak Ada LPB' },
    ],
    []
  );

  const totalGrandTotal = useMemo(() => {
    if (!invoices || !Array.isArray(invoices)) return 0;
    return invoices.reduce((acc, row) => acc + (Number(row.grand_total) || 0), 0);
  }, [invoices]);

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: () => {
          const isAllSelected =
            invoices.length > 0 && selectedInvoices.length === invoices.length;
          const isIndeterminate =
            selectedInvoices.length > 0 &&
            selectedInvoices.length < invoices.length;

          return (
            <input
              type="checkbox"
              checked={isAllSelected}
              ref={(input) => {
                if (input) input.indeterminate = isIndeterminate;
              }}
              onChange={() => onSelectAllInvoices(invoices)}
              className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
          );
        },
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={selectedInvoices.includes(row.original.id)}
            onChange={() => onSelectInvoice(row.original.id)}
            className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
          />
        ),
        enableSorting: false,
        enableHiding: false,
        enableColumnFilter: false,
      }),
      columnHelper.accessor("tanggal", {
        header: ({ column }) => {
          const filterValue = column.getFilterValue() || { from: "", to: "" };
          return (
            <div className="space-y-0.5">
              <div className="font-medium text-xs">Tanggal</div>
              <div className="flex flex-col gap-0.5">
                <DateFilter
                  value={filterValue.from ?? ""}
                  onChange={(val) => {
                    column.setFilterValue({ ...filterValue, from: val });
                    setPage(1);
                  }}
                  placeholder="Dari"
                />
                <DateFilter
                  value={filterValue.to ?? ""}
                  onChange={(val) => {
                    column.setFilterValue({ ...filterValue, to: val });
                    setPage(1);
                  }}
                  placeholder="Sampai"
                />
              </div>
            </div>
          );
        },
        cell: (info) => {
          const val =
            info.row.original.purchaseOrder?.packing?.tanggal_packing ||
            info.getValue();
          return (
            <span className="text-xs text-gray-600">
              {val ? formatDate(val) : "-"}
            </span>
          );
        },
      }),
      columnHelper.accessor("no_invoice", {
        header: ({ column }) => (
          <div className="space-y-1">
            <div className="font-medium text-xs">No Invoice</div>
            <TextColumnFilter column={column} placeholder="Filter..." />
          </div>
        ),
        cell: (info) => {
          const value = info.getValue();
          if (!value || value === "-") {
            return <div className="font-medium text-gray-900">-</div>;
          }
          return (
            <div className="flex items-center gap-1 font-medium text-gray-900">
              <span>{value}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(value);
                  toastService.success(`No Invoice ${value} disalin`);
                }}
                className="p-0.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                title="Salin No Invoice"
              >
                <DocumentDuplicateIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
      }),
      columnHelper.accessor("purchaseOrder.po_number", {
        id: "po_number",
        header: ({ column }) => (
          <div className="space-y-1">
            <div className="font-medium text-xs">No PO</div>
            <TextColumnFilter column={column} placeholder="Filter..." />
          </div>
        ),
        cell: (info) => (
          <div className="font-medium text-gray-900">
            {info.getValue() || "-"}
          </div>
        ),
      }),
      columnHelper.accessor("purchaseOrder.delivery_date", {
        id: "tanggal_expired",
        header: ({ column }) => {
          const filterValue = column.getFilterValue() || { from: "", to: "" };
          return (
            <div className="space-y-0.5">
              <div className="font-medium text-xs">Tgl Exp PO</div>
              <div className="flex flex-col gap-0.5">
                <DateFilter
                  value={filterValue.from ?? ""}
                  onChange={(val) => {
                    column.setFilterValue({ ...filterValue, from: val });
                    setPage(1);
                  }}
                  placeholder="Dari"
                />
                <DateFilter
                  value={filterValue.to ?? ""}
                  onChange={(val) => {
                    column.setFilterValue({ ...filterValue, to: val });
                    setPage(1);
                  }}
                  placeholder="Sampai"
                />
              </div>
            </div>
          );
        },
        cell: (info) => (
          <span className="text-xs text-gray-600">
            {info.getValue() ? formatDate(info.getValue()) : "-"}
          </span>
        ),
        enableSorting: false,
      }),
      columnHelper.accessor(
        (row) => row.purchaseOrder?.laporanPenerimaanBarang?.no_lpb,
        {
          id: "no_lpb",
          header: ({ column }) => (
            <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
              <div className="font-medium text-xs">No LPB</div>
              <AutocompleteCheckboxLimitTag
                options={lpbOptions}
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
                fetchOnClose
                sx={{ minWidth: "90px" }}
              />
            </div>
          ),
          cell: (info) => (
            <div className="font-medium text-gray-900">
              {info.getValue() || "-"}
            </div>
          ),
        },
      ),
      columnHelper.accessor("purchaseOrder.customer.namaCustomer", {
        id: "customerIds",
        header: ({ column }) => (
          <div className="space-y-0.5" onClick={(e) => e.stopPropagation()}>
            <div className="font-medium text-xs">Customer</div>
            <AutocompleteCheckboxLimitTag
              options={customerOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => {
                column.setFilterValue(e.target.value);
                setPage(1);
              }}
              placeholder="All"
              displayKey="namaCustomer"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose
            />
          </div>
        ),
        cell: (info) => (
          <span className="text-xs truncate">
            {info.row.original.purchaseOrder?.customer?.namaCustomer || "-"}
          </span>
        ),
      }),
      columnHelper.accessor("grand_total", {
        header: ({ column }) => (
          <div className="space-y-0.5">
            <div className="font-medium text-xs">Jumlah</div>
            <RangeColumnFilter column={column} setPage={setPage} />
          </div>
        ),
        cell: (info) => formatCurrency(info.getValue()),
      }),
      columnHelper.accessor("status.status_name", {
        id: "status_codes",
        header: ({ column }) => (
          <div
            className="space-y-0.5 max-w-[120px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-medium text-xs">Status</div>
            <AutocompleteCheckboxLimitTag
              options={statusOptions}
              value={column.getFilterValue() ?? []}
              onChange={(e) => {
                column.setFilterValue(e.target.value);
                setPage(1);
              }}
              placeholder="All"
              displayKey="name"
              valueKey="id"
              limitTags={1}
              size="small"
              fetchOnClose
              sx={{ minWidth: "100px" }}
            />
          </div>
        ),
        cell: (info) => {
          const status =
            info.row.original?.status || info.row.original?.statusPembayaran;
          const statusText = status?.status_name || status?.status_code;

          if (!statusText) {
            return <span className="text-sm text-gray-400">-</span>;
          }

          return (
            <StatusBadge
              status={statusText}
              variant={getStatusVariant(status)}
              size="sm"
              dot
            />
          );
        },
        enableSorting: true,
      }),
    ],
    [
      invoices,
      selectedInvoices,
      onSelectInvoice,
      onSelectAllInvoices,
      setPage,
      customerOptions,
      statusOptions,
    ],
  );

  const table = useReactTable({
    ...tableOptions,
    columns,
  });

  const loading = isLoading || isFetching;

  return (
    <div className="space-y-2 flex-1 flex flex-col min-h-0">
      {/* Toolbar - Always show Export Excel, conditionally show selection and filter actions */}
      <div className="flex justify-between items-center shrink-0">
        {/* Left side: Selection actions */}
        {hasSelectedInvoices ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-blue-700">
              {selectedInvoices.length} dipilih
            </span>

            <button
              onClick={handleBulkPrintInvoice}
              disabled={isPrinting}
              className="inline-flex items-center px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              <PrinterIcon className="h-3 w-3 mr-1" />
              {isPrinting ? "..." : "Print"}
            </button>
            <button
              onClick={handleBulkDeleteInvoice}
              disabled={isDeleting}
              className="inline-flex items-center px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
            >
              <TrashIcon className="h-3 w-3 mr-1" />
              {isDeleting ? "..." : "Delete"}
            </button>
          </div>
        ) : (
          <div />
        )}

        {/* Right side: Export Excel and Reset Filter actions */}
        <div className="flex items-center gap-2">
          {onPreviewExcel && (
            <button
              onClick={() =>
                onPreviewExcel(tableOptions.state?.columnFilters || [], tableOptions.state?.sorting || [])
              }
              disabled={previewLoading}
              className="inline-flex items-center px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {previewLoading ? (
                <>
                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1" />
                  Previewing...
                </>
              ) : (
                <>
                  <EyeIcon className="h-3 w-3 mr-1" />
                  Preview Excel
                </>
              )}
            </button>
          )}
          {onExportExcel && (
            <button
              onClick={() =>
                onExportExcel(tableOptions.state?.columnFilters || [], tableOptions.state?.sorting || [])
              }
              disabled={exportLoading}
              className="inline-flex items-center px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50"
            >
              {exportLoading ? (
                <>
                  <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1" />
                  Exporting...
                </>
              ) : (
                <>
                  <ArrowDownTrayIcon className="h-3 w-3 mr-1" />
                  Export Excel
                </>
              )}
            </button>
          )}
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="px-2 py-1 text-xs text-gray-600 hover:text-gray-800 border border-gray-300 rounded hover:bg-gray-50"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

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
        bodyClassName="divide-y divide-gray-100"
        rowClassName="hover:bg-gray-50 cursor-pointer h-7"
        getRowClassName={({ row }) => {
          const isSelected = selectedInvoiceId === row.original.id;
          const isChecked = selectedInvoices.includes(row.original.id);
          if (isSelected) return "bg-blue-200 border-l-4 border-blue-600 font-medium text-gray-900";
          if (isChecked) return "bg-emerald-100 border-l-2 border-emerald-500 text-gray-900";
          return undefined;
        }}
        onRowClick={onViewDetail}
        selectedRowId={selectedInvoiceId}
        cellClassName="px-1.5 py-0.5 whitespace-nowrap text-xs text-gray-900"
        emptyCellClassName="px-1.5 py-0.5 text-center text-gray-500"
        footerRowClassName={`bg-gray-200 font-bold sticky bottom-0 ${(pagination?.totalItems || 0) > 0 ? "z-10" : "z-0"}`}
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
};

export default InvoicePengirimanTableServerSide;
