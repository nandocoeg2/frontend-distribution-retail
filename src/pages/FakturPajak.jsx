import React, { useCallback, useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import useFakturPajakPage from '@/hooks/useFakturPajakPage';
import {
  FakturPajakTableServerSide,
  FakturPajakModal,
  FakturPajakDetailCard,
  FakturPajakExportModal,
  FakturPajakBulkUploadModal,
} from '@/components/fakturPajak';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { ArchiveBoxIcon, ArrowDownTrayIcon, ArrowUpTrayIcon } from '@heroicons/react/24/outline';
import fakturPajakService from '@/services/fakturPajakService';
import toastService from '@/services/toastService';

const FakturPajakPage = () => {
  const queryClient = useQueryClient();

  const {
    createFakturPajak,
    updateFakturPajak,
    deleteFakturPajak: triggerDeleteFakturPajak,
    deleteFakturPajakConfirmation,
    fetchFakturPajakById,
  } = useFakturPajakPage();

  const [selectedFakturPajakForDetail, setSelectedFakturPajakForDetail] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  // Export Excel states
  const [exportLoading, setExportLoading] = useState(false);
  const [showExportConfirmation, setShowExportConfirmation] = useState(false);
  const currentQueryParams = useRef({});

  // Bulk Actions State
  const [bulkDeleteConfirmation, setBulkDeleteConfirmation] = useState({
    show: false,
    ids: [],
  });
  const [bulkDeleteLoading, setBulkDeleteLoading] = useState(false);

  const handleBulkDeleteClick = (ids) => {
    setBulkDeleteConfirmation({ show: true, ids });
  };

  const confirmBulkDelete = async () => {
    try {
      setBulkDeleteLoading(true);
      await fakturPajakService.bulkDeleteFakturPajak(bulkDeleteConfirmation.ids);
      toastService.success('Faktur Pajak terpilih berhasil dihapus');
      setBulkDeleteConfirmation({ show: false, ids: [] });
      await queryClient.invalidateQueries({ queryKey: ['fakturPajak'] });
    } catch (err) {
      toastService.error(err.message || 'Gagal menghapus Faktur Pajak');
    } finally {
      setBulkDeleteLoading(false);
    }
  };

  // Handle query params change from table component
  const handleQueryParamsChange = useCallback((params) => {
    currentQueryParams.current = params;
  }, []);

  // Export Excel confirmation
  const handleExportExcel = () => {
    setShowExportConfirmation(true);
  };

  const confirmExportExcel = async () => {
    try {
      setShowExportConfirmation(false);
      setExportLoading(true);

      // Get current filters from table
      const { filters = {}, sorting = [] } = currentQueryParams.current || {};

      // Sertakan sorting tabel agar hasil export Excel berurutan sama dengan di sistem
      const exportParams = { ...filters };
      if (sorting.length > 0) {
        exportParams.sortBy = sorting[0].id;
        exportParams.sortOrder = sorting[0].desc ? 'desc' : 'asc';
      }

      await fakturPajakService.exportExcel(exportParams);
      toastService.success('Data Faktur Pajak berhasil diexport ke Excel');
    } catch (err) {
      console.error('Export failed:', err);
      toastService.error(err.message || 'Gagal mengexport data Faktur Pajak');
    } finally {
      setExportLoading(false);
    }
  };

  const handleDeleteConfirm = useCallback(async () => {
    await deleteFakturPajakConfirmation.confirmDelete();
    // Invalidate queries to refresh data
    await queryClient.invalidateQueries({ queryKey: ['fakturPajak'] });
  }, [deleteFakturPajakConfirmation, queryClient]);

  const openCreateModal = () => {
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
  };

  const openExportModal = () => {
    setIsExportModalOpen(true);
  };

  const closeExportModal = () => {
    setIsExportModalOpen(false);
  };

  const handleViewDetail = useCallback(
    async (fakturPajak) => {
      if (!fakturPajak?.id) {
        return;
      }
      setDetailLoading(true);
      try {
        const detail = await fetchFakturPajakById(fakturPajak.id);
        setSelectedFakturPajakForDetail(detail || fakturPajak);
      } catch (err) {
        console.warn('Failed to fetch faktur pajak details, using list data:', err.message);
        setSelectedFakturPajakForDetail(fakturPajak);
      } finally {
        setDetailLoading(false);
      }
    },
    [fetchFakturPajakById]
  );

  const handleCloseDetail = () => {
    setSelectedFakturPajakForDetail(null);
    setDetailLoading(false);
  };

  const handleCreateSubmit = async (payload) => {
    const result = await createFakturPajak(payload);
    if (result) {
      // Invalidate queries to refresh data
      await queryClient.invalidateQueries({ queryKey: ['fakturPajak'] });
      setIsCreateModalOpen(false);
    }
  };

  const handleDetailUpdate = useCallback(async () => {
    // Invalidate queries and refresh detail
    await queryClient.invalidateQueries({ queryKey: ['fakturPajak'] });
    if (selectedFakturPajakForDetail?.id) {
      try {
        const refreshedDetail = await fetchFakturPajakById(selectedFakturPajakForDetail.id);
        setSelectedFakturPajakForDetail(refreshedDetail);
      } catch (error) {
        console.warn('Failed to refresh faktur pajak detail:', error);
      }
    }
  }, [queryClient, selectedFakturPajakForDetail, fetchFakturPajakById]);

  const handleDelete = (fakturPajak) => {
    if (!fakturPajak?.id) {
      return;
    }
    triggerDeleteFakturPajak(fakturPajak.id);
  };

  const handleBulkExportEFaktur = useCallback(async (selectedIds) => {
    if (!selectedIds || selectedIds.length === 0) return;
    try {
      const response = await fakturPajakService.exportFakturPajak({
        format: 'xml',
        ids: selectedIds.join(','),
      });

      const blob = new Blob([response.data], { type: 'application/xml' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `efaktur-djp-selected-${Date.now()}.xml`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toastService.success(`Berhasil mengekspor ${selectedIds.length} e-Faktur (XML)`);
    } catch (err) {
      console.error('Export e-Faktur error:', err);
      toastService.error(err?.message || 'Gagal mengekspor e-Faktur');
    }
  }, []);

  return (
    <div>
      <div className='bg-white shadow rounded-lg overflow-hidden'>
        <div className='px-3 py-3 space-y-2'>
          <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
            <h3 className='text-sm font-semibold text-gray-900'>Faktur Pajak</h3>
            <div className='flex flex-wrap items-center gap-2'>
              <button
                onClick={handleExportExcel}
                disabled={exportLoading}
                className='inline-flex items-center justify-center px-2.5 py-1.5 text-xs text-white bg-green-600 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed'
              >
                {exportLoading ? (
                  <>
                    <div className='animate-spin rounded-full h-3 w-3 border-b-2 border-white mr-1.5'></div>
                    Exporting...
                  </>
                ) : (
                  <>
                    <ArrowDownTrayIcon className='h-4 w-4 mr-1.5' />
                    Export Excel
                  </>
                )}
              </button>
              <button
                onClick={() => setIsBulkUploadModalOpen(true)}
                className='inline-flex items-center justify-center px-2.5 py-1.5 text-xs text-white bg-blue-600 rounded hover:bg-blue-700'
              >
                <ArrowUpTrayIcon className='h-4 w-4 mr-1.5' />
                Bulk Upload DJP PDF
              </button>
            </div>
          </div>

          <FakturPajakTableServerSide
            onView={handleViewDetail}
            onDelete={handleDelete}
            onBulkExportEFaktur={handleBulkExportEFaktur}
            onBulkDelete={handleBulkDeleteClick}
            deleteLoading={deleteFakturPajakConfirmation.loading}
            initialPage={1}
            initialLimit={10}
            selectedFakturPajakId={selectedFakturPajakForDetail?.id}
            onQueryParamsChange={handleQueryParamsChange}
          />
        </div>
      </div>

      <FakturPajakModal
        isOpen={isCreateModalOpen}
        onClose={closeCreateModal}
        onSubmit={handleCreateSubmit}
        isEdit={false}
      />

      <FakturPajakExportModal
        isOpen={isExportModalOpen}
        onClose={closeExportModal}
      />

      <FakturPajakBulkUploadModal
        isOpen={isBulkUploadModalOpen}
        onClose={() => setIsBulkUploadModalOpen(false)}
        onSuccess={async () => {
          await queryClient.invalidateQueries({ queryKey: ['fakturPajak'] });
        }}
      />

      <ConfirmationDialog
        show={deleteFakturPajakConfirmation.showConfirm}
        onClose={deleteFakturPajakConfirmation.hideDeleteConfirmation}
        onConfirm={handleDeleteConfirm}
        title={deleteFakturPajakConfirmation.title}
        message={deleteFakturPajakConfirmation.message}
        type='danger'
        confirmText='Hapus'
        cancelText='Batal'
        loading={deleteFakturPajakConfirmation.loading}
      />

      {/* Faktur Pajak Detail Card */}
      {selectedFakturPajakForDetail && (
        <FakturPajakDetailCard
          fakturPajak={selectedFakturPajakForDetail}
          onClose={handleCloseDetail}
          loading={detailLoading}
          updateFakturPajak={updateFakturPajak}
          onUpdate={handleDetailUpdate}
        />
      )}

      <ConfirmationDialog
        show={showExportConfirmation}
        onClose={() => setShowExportConfirmation(false)}
        onConfirm={confirmExportExcel}
        title='Konfirmasi Export'
        message='Apakah Anda yakin ingin mengexport data Faktur Pajak ini ke Excel?'
        type='info'
        confirmText='Ya, Export'
        cancelText='Batal'
        loading={exportLoading}
      />

      <ConfirmationDialog
        show={bulkDeleteConfirmation.show}
        onClose={() => setBulkDeleteConfirmation({ show: false, ids: [] })}
        onConfirm={confirmBulkDelete}
        title='Hapus Faktur Pajak'
        message={`Apakah Anda yakin ingin menghapus ${bulkDeleteConfirmation.ids.length} Faktur Pajak yang dipilih?`}
        type='danger'
        confirmText='Hapus'
        cancelText='Batal'
        loading={bulkDeleteLoading}
      />
    </div>
  );
};

export default FakturPajakPage;
