import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TandaTerimaFakturExportPreviewModal from '../../components/tandaTerimaFaktur/TandaTerimaFakturExportPreviewModal';
import { exportPreviewRowsToExcel } from '../../utils/exportPreviewExcel';

vi.mock('../../utils/exportPreviewExcel', () => ({
  exportPreviewRowsToExcel: vi.fn(),
  exportTimestamp: () => '20260101_000000',
}));

describe('TandaTerimaFakturExportPreviewModal', () => {
  const sampleData = {
    headers: [
      'TANGGAL TAGIHAN',
      'CUSTOMER',
      'NO INVOICE',
      'TOP',
      'TOTAL TTF',
      'TANGGAL KIRIM POS',
      'TANGGAL PROSES DC',
      'JATUH TEMPO',
      'TANGGAL BAYAR',
      'PAYMENT',
      'SELISIH',
      'KETERANGAN',
      'STATUS',
    ],
    data: [
      {
        tanggal: '28/08/2026',
        customer: 'PT Maju Jaya',
        invoice_no: 'INV-2026-001',
        top: 'TOP30',
        grand_total: 10000000,
        tanggal_print_ttf1: '29/08/2026',
        tanggal_upload_ttf2: '30/08/2026',
        tanggal_jatuh_tempo: '28/09/2026',
        tanggal_bayar: '25/09/2026',
        payment: 10000000,
        selisih: 0,
        keterangan: 'Payment full',
        status: 'PAID',
      },
    ],
    totalItems: 1,
  };

  it('renders modal with title and table columns when open', () => {
    render(
      <TandaTerimaFakturExportPreviewModal
        isOpen={true}
        onClose={vi.fn()}
        previewData={sampleData}
        previewLoading={false}
        onExport={vi.fn()}
      />
    );

    expect(screen.getByText('Preview Hasil Export Excel Tanda Terima Faktur')).toBeDefined();
    expect(screen.getByText('PT Maju Jaya')).toBeDefined();
    expect(screen.getByText('INV-2026-001')).toBeDefined();
    expect(screen.getByText('TOP30')).toBeDefined();
    expect(screen.getByText('Payment full')).toBeDefined();
    expect(screen.getByText('Download Excel')).toBeDefined();
  });

  it('exports the previewed rows when Download Excel button is clicked', () => {
    render(
      <TandaTerimaFakturExportPreviewModal
        isOpen={true}
        onClose={vi.fn()}
        previewData={sampleData}
        previewLoading={false}
        onExport={vi.fn()}
      />
    );

    const downloadBtn = screen.getByRole('button', { name: /Download Excel/i });
    fireEvent.click(downloadBtn);
    expect(exportPreviewRowsToExcel).toHaveBeenCalledWith(
      expect.objectContaining({
        rows: [expect.objectContaining({ invoice_no: 'INV-2026-001' })],
      })
    );
  });

  it('shows loading state when previewLoading is true', () => {
    render(
      <TandaTerimaFakturExportPreviewModal
        isOpen={true}
        onClose={vi.fn()}
        previewData={null}
        previewLoading={true}
        onExport={vi.fn()}
      />
    );

    expect(screen.getByText('Menyiapkan preview data...')).toBeDefined();
  });
});
