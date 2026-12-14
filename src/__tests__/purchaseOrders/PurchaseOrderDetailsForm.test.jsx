import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import PurchaseOrderDetailsForm from '@/components/purchaseOrders/PurchaseOrderDetailsForm.jsx';

vi.mock('@/services/itemService', () => ({
  getItems: vi.fn().mockResolvedValue({ success: true, data: { data: [] } }),
  searchItems: vi.fn(),
}));
vi.mock('@/components/common/Autocomplete', () => ({ default: () => null }));

const Harness = () => {
  const [details, setDetails] = useState([{
    plu: '4039082', nama_barang: 'JAS HUJAN', itemId: 'item-1',
    quantity_carton: 6, quantity_pcs: 0, qty_per_carton: 1,
    total_quantity_order: 6, harga: 9979, potongan_a: 0, potongan_b: 3.5,
  }]);
  return <PurchaseOrderDetailsForm details={details} onDetailsChange={setDetails} />;
};

describe('PurchaseOrderDetailsForm - Per Carton', () => {
  it('bisa diubah dan total pcs dihitung ulang', async () => {
    await act(async () => { render(<Harness />); });
    const input = screen.getByLabelText('Per Carton');
    expect(input.readOnly).toBe(false);

    fireEvent.change(input, { target: { value: '100' } });

    expect(input.value).toBe('100');
    expect(screen.getByText('600')).toBeTruthy();
  });

  it('bisa dikosongkan dulu sebelum mengetik angka baru', async () => {
    await act(async () => { render(<Harness />); });
    const input = screen.getByLabelText('Per Carton');

    fireEvent.change(input, { target: { value: '' } });

    expect(input.value).toBe('');
  });
});
