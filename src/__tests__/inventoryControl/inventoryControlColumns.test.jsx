// @vitest-environment happy-dom
import React from 'react';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

vi.mock('../../services/inventoryControlService', () => ({
  getInventoryControl: vi.fn(),
  exportInventoryControlExcel: vi.fn(),
}));
vi.mock('../../services/toastService', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

import InventoryControl from '../../pages/InventoryControl.jsx';
import { getInventoryControl } from '../../services/inventoryControlService';

const period = (month, label, stockIn, stockOut) => ({
  periodKey: `${label}_${month}`,
  label,
  monthName: month === 9 ? 'SEPTEMBER 2026' : 'OKTOBER 2026',
  year: 2026,
  month,
  stockIn,
  stockOut,
});

const respond = (months) =>
  getInventoryControl.mockResolvedValue({
    data: {
      data: [{ itemId: '1', namaBarang: 'PAPER BAG', plu: '4225502', stockAwal: 1000, months }],
    },
  });

const texts = (selector) =>
  Array.from(document.querySelectorAll(selector)).map((el) => el.textContent.trim());

describe('Inventory Control columns', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => cleanup());

  it('shows stock awal, awal + masuk, and the remainder in every month', async () => {
    respond([period(9, 'Sep 2026', 300, 100), period(10, 'Okt 2026', 0, 50)]);
    render(<InventoryControl />);
    fireEvent.click(screen.getByText('Monthly (Bulanan)'));

    await waitFor(() =>
      expect(texts('tbody tr td').slice(2)).toEqual(
        ['1.000', '300', '1.300', '100', '1.200', '1.200', '0', '1.200', '50', '1.150']
      )
    );
    expect(texts('tfoot td').slice(2)).toEqual(texts('tbody tr td').slice(2).map((v) => v));
    expect(screen.getAllByText('STOCK AWAL')).toHaveLength(2);
    expect(screen.queryByText('STOCK AKHIR')).toBeNull();
    expect(screen.queryByText('TOTAL STOCK IN')).toBeNull();
    expect(screen.queryByPlaceholderText('Filter Stock Awal...')).toBeNull();
  });

  it('keeps the monthly in and out totals in the weekly view', async () => {
    respond([period(9, 'W1', 200, 0), period(9, 'W2', 100, 100)]);
    render(<InventoryControl />);

    await waitFor(() =>
      expect(texts('tbody tr td').slice(2)).toEqual(
        ['1.000', '200', '100', '300', '1.300', '0', '100', '100', '1.200']
      )
    );
    expect(screen.getByText('TOTAL STOCK IN')).toBeTruthy();
    expect(screen.getByText('TOTAL STOCK OUT')).toBeTruthy();
    const monthHeader = screen.getByText('SEPTEMBER 2026');
    expect(monthHeader.getAttribute('colspan')).toBe('9');
  });
});
