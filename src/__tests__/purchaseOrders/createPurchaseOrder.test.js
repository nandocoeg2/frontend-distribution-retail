import { describe, it, expect, vi, afterEach } from 'vitest';
import api from '../../services/apiService';
import purchaseOrderService from '../../services/purchaseOrderService';
import { buildCreatePoErrorMessage } from '../../utils/purchaseOrderError';

describe('input PO manual', () => {
  afterEach(() => vi.restoreAllMocks());

  it('mengirim form lewat apiService sebagai multipart', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ success: true, data: { id: 'po-1' } });

    const result = await purchaseOrderService.createPurchaseOrder({ po_number: 'PO1', companyId: 'comp-1' });

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/purchase-orders/');
    expect(body.get('po_number')).toBe('PO1');
    expect(body.get('companyId')).toBe('comp-1');
    expect(config.headers['Content-Type']).toBe('multipart/form-data');
    expect(result.data.id).toBe('po-1');
  });

  it('menampilkan penyebab asli tanpa saran Schedule Price', () => {
    const message = buildCreatePoErrorMessage('Purchase Order with this PO Number already exists');

    expect(message).toContain('already exists');
    expect(message).not.toContain('Schedule Price');
  });

  it('menambahkan saran jika masalahnya Schedule Price', () => {
    const message = buildCreatePoErrorMessage('Item tidak memiliki Schedule Price untuk customer "X"');

    expect(message).toContain('Silakan pastikan Schedule Price');
  });

  it('menjelaskan sesi yang habis', () => {
    expect(buildCreatePoErrorMessage('Unauthorized')).toContain('Sesi login sudah habis');
  });
});
