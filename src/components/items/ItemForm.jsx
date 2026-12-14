import React, { useState, useEffect, useMemo } from 'react';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import FormField from '../common/FormField';
import FormSection from '../common/FormSection';
import Autocomplete from '../common/Autocomplete';
import { MultiSelect } from '../ui';
import { getMixableItems } from '../../services/itemService';
import { getCompanies } from '../../services/companyService';
import { supplierItemPriceService } from '../../services/supplierItemPriceService';
import useSupplierSearch from '../../hooks/useSupplierSearch';
import authService from '../../services/authService';

const DEFAULT_FORM_STATE = {
  companyId: '',
  plu: '',
  item_code: '',
  nama_barang: '',
  eanBarcode: '',
  uom: 'PCS',
  allow_mixed_carton: true,
  mixedWithItemIds: [],
  berat: '0',
  panjang: '0',
  lebar: '0',
  tinggi: '0',
  karton_berat: '',
  karton_panjang: '',
  karton_lebar: '',
  karton_tinggi: '',
  stok_quantity: '0',
  stok_awal: '',
  tanggal_stok_awal: '',
  min_stok: '0',
  qty_per_carton: '0',
  stockAdjustment: '',
  harga: '0',
  pot1: '0',
  harga1: '0',
  pot2: '0',
  harga2: '0',
  ppn: '0'
};

// Stable reference for empty initial data to prevent infinite re-renders
const EMPTY_INITIAL_DATA = {};

const legacyDimensionMatchers = ['dimensiBarang', 'dimensi'];
const itemStockSources = ['itemStock', 'itemStocks', 'item_stock'];
const itemPriceSources = ['itemPrice', 'itemPrices', 'item_price'];

const getDimensionValue = (source, field) => {
  if (source == null) {
    return '0';
  }

  const directValue = source[field];
  if (directValue !== undefined && directValue !== null) {
    return String(directValue);
  }

  for (const key of legacyDimensionMatchers) {
    const candidate = source[key];
    if (candidate && typeof candidate === 'object' && candidate[field] !== undefined && candidate[field] !== null) {
      return String(candidate[field]);
    }
  }

  if (Array.isArray(source.dimensiBarang)) {
    const [firstEntry] = source.dimensiBarang;
    if (firstEntry && firstEntry[field] !== undefined && firstEntry[field] !== null) {
      return String(firstEntry[field]);
    }
  }

  return '0';
};

const getCartonDimensionValue = (source, field) => {
  if (source == null) {
    return '';
  }

  const cartonSource =
    source.dimensiKarton ||
    source.cartonDimension ||
    source.dimensionCarton ||
    source.cargoDimension;

  if (cartonSource && typeof cartonSource === 'object' && cartonSource[field] !== undefined && cartonSource[field] !== null) {
    return String(cartonSource[field]);
  }

  return '';
};

const getStockValue = (source, field) => {
  if (source == null) {
    return '0';
  }

  for (const key of itemStockSources) {
    const candidate = source?.[key];
    if (candidate && typeof candidate === 'object' && candidate[field] !== undefined && candidate[field] !== null) {
      return String(candidate[field]);
    }
  }

  return '0';
};

// Stok awal is optional, so a missing value stays empty instead of becoming 0
const getOpeningStock = (source) => {
  const stock = itemStockSources.map((key) => source?.[key]).find(Boolean);
  return {
    stok_awal: stock?.stok_awal != null ? String(stock.stok_awal) : '',
    tanggal_stok_awal: stock?.tanggal_stok_awal ? String(stock.tanggal_stok_awal).slice(0, 10) : '',
  };
};

const getPriceValue = (source, field) => {
  if (source == null) {
    return '0';
  }

  for (const key of itemPriceSources) {
    const candidate = source?.[key];
    if (candidate && typeof candidate === 'object') {
      const value = candidate[field];
      if (value !== undefined && value !== null) {
        return String(value);
      }
    }

    if (Array.isArray(candidate) && candidate.length > 0) {
      const [firstEntry] = candidate;
      if (firstEntry && firstEntry[field] !== undefined && firstEntry[field] !== null) {
        return String(firstEntry[field]);
      }
    }
  }

  return '0';
};

const parseInteger = (value, fallback = 0) => {
  if (value === '' || value === null || value === undefined) {
    return fallback;
  }
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const parseDecimal = (value, fallback = 0) => {
  if (value === '' || value === null || value === undefined) {
    return fallback;
  }
  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const ItemForm = ({ onSubmit, onClose, initialData = EMPTY_INITIAL_DATA, loading = false, error = null }) => {
  const [formData, setFormData] = useState(() => ({ ...DEFAULT_FORM_STATE }));
  const [mixableItems, setMixableItems] = useState([]);
  const [loadingMixableItems, setLoadingMixableItems] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);

  // Supplier prices state
  const [supplierPrices, setSupplierPrices] = useState([]);
  const { searchResults: supplierResults = [], loading: supplierSearchLoading, searchSuppliers } = useSupplierSearch();
  const supplierOptions = supplierResults.map((s) => ({ id: s.id, label: s.name, code: s.code }));

  const memoizedInitialData = useMemo(() => initialData, [initialData]);

  // Get default company from logged-in user
  const defaultCompanyId = useMemo(() => {
    const company = authService.getCompanyData();
    return company?.id || '';
  }, []);

  // Fetch companies for dropdown
  useEffect(() => {
    const fetchCompanies = async () => {
      setLoadingCompanies(true);
      try {
        const response = await getCompanies(1, 100); // Get up to 100 companies
        const data = response?.data?.data || response?.data || [];
        setCompanies(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Failed to fetch companies:', error);
        setCompanies([]);
      } finally {
        setLoadingCompanies(false);
      }
    };

    fetchCompanies();
  }, []);

  // Load mixable items when allow_mixed_carton is true
  useEffect(() => {
    const loadMixableItems = async () => {
      if (!formData.allow_mixed_carton) {
        setMixableItems([]);
        return;
      }

      setLoadingMixableItems(true);
      try {
        const response = await getMixableItems();
        const items = response.data || [];
        // Filter out current item if editing
        const filtered = items.filter(item => item.id !== memoizedInitialData?.id);
        setMixableItems(filtered);
      } catch (error) {
        console.error('Failed to load mixable items:', error);
      } finally {
        setLoadingMixableItems(false);
      }
    };

    loadMixableItems();
  }, [formData.allow_mixed_carton, memoizedInitialData?.id]);

  // Load existing supplier prices when editing
  useEffect(() => {
    if (!memoizedInitialData?.id) return;
    const loadSupplierPrices = async () => {
      try {
        const res = await supplierItemPriceService.getAllWithFilters(1, 100, { itemId: memoizedInitialData.id });
        const rows = res?.data?.data?.data || res?.data?.data || [];
        if (Array.isArray(rows) && rows.length > 0) {
          setSupplierPrices(rows.map((r) => ({
            id: r.id,
            supplierId: r.supplierId,
            supplierName: r.supplier?.name || '',
            harga_pcs: r.harga_pcs != null ? String(r.harga_pcs) : '',
            spesifikasi: r.spesifikasi || '',
          })));
        }
      } catch (e) {
        console.error('Failed to load supplier prices:', e);
      }
    };
    loadSupplierPrices();
  }, [memoizedInitialData?.id]);

  // Helper function to calculate prices after discounts
  const calculatePricesAfterDiscount = (harga, pot1, pot2) => {
    const hargaNum = parseFloat(harga) || 0;
    const pot1Num = parseFloat(pot1) || 0;
    const pot2Num = parseFloat(pot2) || 0;

    // Harga1 = Harga Dasar - (Harga Dasar * pot1/100)
    const harga1 = hargaNum - (hargaNum * pot1Num / 100);
    // Harga2 = Harga1 - (Harga1 * pot2/100)
    const harga2 = harga1 - (harga1 * pot2Num / 100);

    return {
      harga1: harga1.toFixed(2),
      harga2: harga2.toFixed(2)
    };
  };

  useEffect(() => {
    if (!memoizedInitialData || Object.keys(memoizedInitialData).length === 0) {
      // For new items, set default company
      setFormData({ ...DEFAULT_FORM_STATE, companyId: defaultCompanyId });
      return;
    }

    // Extract mixedWithItemIds from relationships
    const mixedWithItemIds = memoizedInitialData.mixedWithItems?.map(
      rel => rel.mixedWithItemId
    ) || [];

    // Get price values
    const harga = getPriceValue(memoizedInitialData, 'harga');
    const pot1 = getPriceValue(memoizedInitialData, 'pot1');
    const pot2 = getPriceValue(memoizedInitialData, 'pot2');

    // Auto-calculate harga1 and harga2 based on harga and potongan
    const calculated = calculatePricesAfterDiscount(harga, pot1, pot2);

    setFormData({
      companyId: memoizedInitialData.companyId || defaultCompanyId,
      plu: memoizedInitialData.plu || '',
      item_code: memoizedInitialData.item_code || '',
      nama_barang: memoizedInitialData.nama_barang || '',
      eanBarcode: memoizedInitialData.eanBarcode || '',
      uom: memoizedInitialData.uom || DEFAULT_FORM_STATE.uom,
      allow_mixed_carton: Boolean(
        memoizedInitialData.allow_mixed_carton ?? true
      ),
      mixedWithItemIds,
      berat: getDimensionValue(memoizedInitialData, 'berat'),
      panjang: getDimensionValue(memoizedInitialData, 'panjang'),
      lebar: getDimensionValue(memoizedInitialData, 'lebar'),
      tinggi: getDimensionValue(memoizedInitialData, 'tinggi'),
      karton_berat: getCartonDimensionValue(memoizedInitialData, 'berat'),
      karton_panjang: getCartonDimensionValue(memoizedInitialData, 'panjang'),
      karton_lebar: getCartonDimensionValue(memoizedInitialData, 'lebar'),
      karton_tinggi: getCartonDimensionValue(memoizedInitialData, 'tinggi'),
      stok_quantity: getStockValue(memoizedInitialData, 'stok_quantity'),
      ...getOpeningStock(memoizedInitialData),
      min_stok: getStockValue(memoizedInitialData, 'min_stok'),
      qty_per_carton: getStockValue(memoizedInitialData, 'qty_per_carton'),
      stockAdjustment: getStockValue(memoizedInitialData, 'stockAdjustment') === '0' ? '' : getStockValue(memoizedInitialData, 'stockAdjustment'),
      harga: harga,
      pot1: pot1,
      harga1: calculated.harga1,  // Auto-calculated
      pot2: pot2,
      harga2: calculated.harga2,  // Auto-calculated
      ppn: getPriceValue(memoizedInitialData, 'ppn')
    });
  }, [memoizedInitialData, defaultCompanyId]);

  const handleChange = ({ target }) => {
    const { name, value, type, checked } = target;

    setFormData(prev => {
      const newData = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value
      };

      // Auto-calculate harga1 and harga2 when harga, pot1, or pot2 changes
      if (name === 'harga' || name === 'pot1' || name === 'pot2') {
        const harga = name === 'harga' ? value : prev.harga;
        const pot1 = name === 'pot1' ? value : prev.pot1;
        const pot2 = name === 'pot2' ? value : prev.pot2;

        const calculated = calculatePricesAfterDiscount(harga, pot1, pot2);
        newData.harga1 = calculated.harga1;
        newData.harga2 = calculated.harga2;
      }

      return newData;
    });

    // Clear mixedWithItemIds when allow_mixed_carton is disabled
    if (name === 'allow_mixed_carton' && !checked) {
      setFormData(prev => ({ ...prev, mixedWithItemIds: [] }));
    }
  };

  const handleMixedItemsChange = (selectedIds) => {
    setFormData(prev => ({
      ...prev,
      mixedWithItemIds: selectedIds
    }));
  };

  // Supplier price handlers
  const handleAddSupplierPrice = () => {
    setSupplierPrices((prev) => [...prev, { supplierId: '', supplierName: '', harga_pcs: '', spesifikasi: '' }]);
  };

  const handleRemoveSupplierPrice = (index) => {
    setSupplierPrices((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSupplierPriceChange = (index, field, value) => {
    setSupplierPrices((prev) => prev.map((row, i) => i === index ? { ...row, [field]: value } : row));
  };

  const handleSupplierPriceSupplierChange = (index, value) => {
    const selected = supplierOptions.find((o) => o.id === value);
    setSupplierPrices((prev) => prev.map((row, i) => i === index ? { ...row, supplierId: value, supplierName: selected?.label || '' } : row));
  };

  const hasOpeningStock = formData.stok_awal !== '' && formData.tanggal_stok_awal !== '';

  const handleSubmit = (event) => {
    event.preventDefault();
    const dataToSubmit = {
      companyId: formData.companyId,
      plu: formData.plu?.trim(),
      item_code: formData.item_code?.trim() || null,
      nama_barang: formData.nama_barang?.trim(),
      allow_mixed_carton: Boolean(formData.allow_mixed_carton)
    };

    const eanBarcode = formData.eanBarcode?.trim();
    if (eanBarcode) {
      dataToSubmit.eanBarcode = eanBarcode;
    }

    const uom = formData.uom?.trim();
    if (uom) {
      dataToSubmit.uom = uom.toUpperCase();
    }

    dataToSubmit.dimensi = {
      berat: parseDecimal(formData.berat),
      panjang: parseDecimal(formData.panjang),
      lebar: parseDecimal(formData.lebar),
      tinggi: parseDecimal(formData.tinggi)
    };

    dataToSubmit.itemStock = {
      stok_quantity: parseInteger(formData.stok_quantity),
      min_stok: parseInteger(formData.min_stok),
      qty_per_carton: parseInteger(formData.qty_per_carton),
      stockAdjustment: formData.stockAdjustment !== '' ? parseInteger(formData.stockAdjustment) : null,
    };

    // Sent when filled, or as null to clear a stored value. Otherwise left out.
    const storedOpening = getOpeningStock(memoizedInitialData);
    const hasOpeningInput = formData.stok_awal !== '' || formData.tanggal_stok_awal !== '';
    if (hasOpeningInput || storedOpening.stok_awal !== '') {
      dataToSubmit.itemStock.stok_awal = formData.stok_awal !== '' ? parseInteger(formData.stok_awal) : null;
      dataToSubmit.itemStock.tanggal_stok_awal = formData.tanggal_stok_awal || null;
    }

    const dimensiKartonPayload = {
      berat: parseDecimal(formData.karton_berat),
      panjang: parseDecimal(formData.karton_panjang),
      lebar: parseDecimal(formData.karton_lebar),
      tinggi: parseDecimal(formData.karton_tinggi)
    };
    const hasDimensiKarton = ['karton_berat', 'karton_panjang', 'karton_lebar', 'karton_tinggi'].some(
      key => formData[key] !== '' && formData[key] !== null && formData[key] !== undefined
    );
    if (hasDimensiKarton) {
      dataToSubmit.dimensiKarton = dimensiKartonPayload;
    }

    dataToSubmit.itemPrice = {
      harga: parseDecimal(formData.harga),
      pot1: parseDecimal(formData.pot1),
      harga1: parseDecimal(formData.harga1),
      pot2: parseDecimal(formData.pot2),
      harga2: parseDecimal(formData.harga2),
      ppn: parseDecimal(formData.ppn)
    };

    // Add mixed carton relationships if allowed
    if (formData.allow_mixed_carton && formData.mixedWithItemIds.length > 0) {
      dataToSubmit.mixedWithItemIds = formData.mixedWithItemIds;
    }

    // Add supplier prices
    dataToSubmit.supplierPrices = supplierPrices
      .filter((sp) => sp.supplierId && sp.harga_pcs !== '')
      .map((sp) => ({
        id: sp.id || undefined,
        supplierId: sp.supplierId,
        harga_pcs: parseDecimal(sp.harga_pcs),
        spesifikasi: sp.spesifikasi?.trim() || undefined,
      }));

    onSubmit(dataToSubmit);
  };

  const isEditMode = Boolean(memoizedInitialData?.id);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <div className="bg-red-50 border border-red-200 rounded-md p-3">
          <div className="flex items-start gap-2">
            <svg className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <div className="flex-1">
              <p className="text-red-800 text-xs font-medium mb-1">Validasi Gagal</p>
              <ul className="text-red-700 text-xs space-y-0.5">
                {error.split('\n').map((line, index) => (
                  <li key={index} className="flex items-start gap-1">
                    <span className="text-red-400">•</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}

      <FormSection
        title="Informasi Dasar"
      >
        <div className="mb-4">
          <label htmlFor="companyId" className="block text-sm font-medium text-gray-700 mb-1">
            Company <span className="text-red-500">*</span>
          </label>
          <select
            id="companyId"
            name="companyId"
            value={formData.companyId}
            onChange={handleChange}
            required
            disabled={loading || loadingCompanies || !!defaultCompanyId}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
          >
            <option value="">{loadingCompanies ? 'Loading companies...' : 'Pilih Company'}</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.kode_company} - {company.nama_perusahaan}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label="PLU (Price Look-Up)"
          name="plu"
          value={formData.plu}
          onChange={handleChange}
          required
          disabled={isEditMode}
          placeholder="Contoh: PLU001"
        />
        <FormField
          label="Item Code"
          name="item_code"
          value={formData.item_code}
          onChange={handleChange}
          required
          placeholder="Contoh: ITM001"
        />
        <FormField
          label="Nama Barang"
          name="nama_barang"
          value={formData.nama_barang}
          onChange={handleChange}
          required
          placeholder="Contoh: Tas Belanja Premium"
        />
        <FormField
          label="EAN Barcode"
          name="eanBarcode"
          value={formData.eanBarcode}
          onChange={handleChange}
          placeholder="Opsional, EAN-8 atau EAN-13"
        />
        <FormField
          label="Satuan (UoM)"
          name="uom"
          value={formData.uom}
          onChange={handleChange}
          required
          placeholder="Contoh: PCS"
        />
        <div className="flex items-start gap-2 pt-2">
          <input
            id="allow_mixed_carton"
            name="allow_mixed_carton"
            type="checkbox"
            checked={Boolean(formData.allow_mixed_carton)}
            onChange={handleChange}
            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <div>
            <label htmlFor="allow_mixed_carton" className="text-sm font-medium text-gray-700">
              Perbolehkan Mixed Carton
            </label>
          </div>
        </div>

        {/* Mixed Carton Relationships */}
        {formData.allow_mixed_carton && (
          <div className="mt-4">
            <MultiSelect
              label="Item yang Boleh Dicampur"
              options={mixableItems.map(item => ({
                value: item.id,
                label: `${item.plu} - ${item.nama_barang}`
              }))}
              value={formData.mixedWithItemIds}
              onChange={handleMixedItemsChange}
              placeholder="Pilih item yang boleh dicampur dengan item ini..."
              loading={loadingMixableItems}
              disabled={loading}
            />

            {/* Display current relationships if editing */}
            {memoizedInitialData?.mixedWithItems && memoizedInitialData.mixedWithItems.length > 0 && (
              <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-xs font-medium text-blue-900 mb-1">Relasi Saat Ini:</p>
                <ul className="text-xs text-blue-800 space-y-1">
                  {memoizedInitialData.mixedWithItems.map(rel => (
                    <li key={rel.id} className="flex items-center">
                      <svg className="h-3 w-3 mr-1 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      {rel.mixedWithItem?.plu} - {rel.mixedWithItem?.nama_barang}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </FormSection>

      <FormSection
        title="Dimensi Karton (Opsional)"
      >
        <FormField
          label="Berat Karton (kg)"
          name="karton_berat"
          type="number"
          value={formData.karton_berat}
          onChange={handleChange}
          min={0}
          step="0.01"
          inputMode="decimal"
        />
        <FormField
          label="Panjang Karton (cm)"
          name="karton_panjang"
          type="number"
          value={formData.karton_panjang}
          onChange={handleChange}
          min={0}
          step="0.1"
          inputMode="decimal"
        />
        <FormField
          label="Lebar Karton (cm)"
          name="karton_lebar"
          type="number"
          value={formData.karton_lebar}
          onChange={handleChange}
          min={0}
          step="0.1"
          inputMode="decimal"
        />
        <FormField
          label="Tinggi Karton (cm)"
          name="karton_tinggi"
          type="number"
          value={formData.karton_tinggi}
          onChange={handleChange}
          min={0}
          step="0.1"
          inputMode="decimal"
        />
      </FormSection>

      <FormSection
        title="Dimensi Unit"
      >
        <FormField
          label="Berat (kg)"
          name="berat"
          type="number"
          value={formData.berat}
          onChange={handleChange}
          min={0}
          step="0.01"
          inputMode="decimal"
        />
        <FormField
          label="Panjang (cm)"
          name="panjang"
          type="number"
          value={formData.panjang}
          onChange={handleChange}
          min={0}
          step="0.1"
          inputMode="decimal"
        />
        <FormField
          label="Lebar (cm)"
          name="lebar"
          type="number"
          value={formData.lebar}
          onChange={handleChange}
          min={0}
          step="0.1"
          inputMode="decimal"
        />
        <FormField
          label="Tinggi (cm)"
          name="tinggi"
          type="number"
          value={formData.tinggi}
          onChange={handleChange}
          min={0}
          step="0.1"
          inputMode="decimal"
        />
      </FormSection>

      <FormSection
        title="Stok"
      >
        <FormField
          label="Stok Awal (pcs)"
          name="stok_awal"
          type="number"
          value={formData.stok_awal}
          onChange={handleChange}
          required={formData.tanggal_stok_awal !== ''}
          min={0}
          step={1}
          inputMode="numeric"
          helperText="Stok sebelum transaksi pada tanggal stok awal"
        />
        <FormField
          label="Tanggal Stok Awal"
          name="tanggal_stok_awal"
          type="date"
          value={formData.tanggal_stok_awal}
          onChange={handleChange}
          required={formData.stok_awal !== ''}
        />
        <FormField
          label="Stok Quantity (pcs)"
          name="stok_quantity"
          type="number"
          value={formData.stok_quantity}
          onChange={handleChange}
          disabled={hasOpeningStock}
          helperText={
            hasOpeningStock
              ? 'Stok saat ini, dihitung otomatis dari Stok Awal dan transaksi'
              : ''
          }
          min={0}
          step={1}
          inputMode="numeric"
        />
        <FormField
          label="Minimum Stok (pcs)"
          name="min_stok"
          type="number"
          value={formData.min_stok}
          onChange={handleChange}
          min={0}
          step={1}
          inputMode="numeric"
        />
        <FormField
          label="Isi per Karton"
          name="qty_per_carton"
          type="number"
          value={formData.qty_per_carton}
          onChange={handleChange}
          min={0}
          step={1}
          inputMode="numeric"
        />

        <FormField
          label="Stok Adjustment (gudang)"
          name="stockAdjustment"
          type="number"
          value={formData.stockAdjustment}
          onChange={handleChange}
          min={0}
          step={1}
          inputMode="numeric"
          placeholder="Stok aktual di gudang"
        />
      </FormSection>

      <FormSection
        title="Harga"
      >
        {/* Row 1: Harga Dasar | PPN */}
        <FormField
          label="Harga Dasar"
          name="harga"
          type="number"
          value={formData.harga}
          onChange={handleChange}
          min={0}
          step="0.01"
          inputMode="decimal"
        />
        <FormField
          label="PPN (%)"
          name="ppn"
          type="number"
          value={formData.ppn}
          onChange={handleChange}
          min={0}
          step="0.01"
          inputMode="decimal"
        />

        {/* Row 2: Potongan A | Harga Setelah Potongan A */}
        <FormField
          label="Potongan A (%)"
          name="pot1"
          type="number"
          value={formData.pot1}
          onChange={handleChange}
          min={0}
          step="0.01"
          inputMode="decimal"
        />
        <FormField
          label="Harga Setelah Potongan A"
          name="harga1"
          type="number"
          value={formData.harga1}
          disabled={true}
        />

        {/* Row 3: Potongan B | Harga Setelah Potongan B */}
        <FormField
          label="Potongan B (%)"
          name="pot2"
          type="number"
          value={formData.pot2}
          onChange={handleChange}
          min={0}
          step="0.01"
          inputMode="decimal"
        />
        <FormField
          label="Harga Setelah Potongan B"
          name="harga2"
          type="number"
          value={formData.harga2}
          disabled={true}
        />
      </FormSection>

      <FormSection title="Harga Suppliers" columns={1}>
        <div className='space-y-3'>
          <div className='flex items-center justify-between'>
            <p className='text-xs text-gray-500'>Atur harga item per supplier — otomatis digunakan saat Stock In</p>
            <button
              type='button'
              onClick={handleAddSupplierPrice}
              className='inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50'
            >
              <PlusIcon className='h-3.5 w-3.5' aria-hidden='true' />
              Tambah Supplier
            </button>
          </div>

          {supplierPrices.length === 0 ? (
            <div className='rounded border border-dashed border-gray-300 bg-gray-50 px-3 py-3 text-center text-xs text-gray-500'>
              Belum ada harga supplier. Klik "Tambah Supplier" untuk menambahkan.
            </div>
          ) : (
            <div className='space-y-2'>
              <div className='hidden sm:grid sm:grid-cols-[1fr_140px_1fr_40px] gap-2 px-1 text-xs font-medium uppercase tracking-wide text-gray-400'>
                <span>Supplier</span>
                <span>Harga/PCS</span>
                <span>Spesifikasi</span>
                <span />
              </div>
              {supplierPrices.map((sp, idx) => (
                <div
                  key={`sp-${idx}`}
                  className='grid grid-cols-1 gap-2 rounded-md border border-gray-200 bg-white p-2.5 sm:grid-cols-[1fr_140px_1fr_40px] sm:items-center'
                >
                  <Autocomplete
                    label='' name={`supplier-${idx}`}
                    options={supplierOptions}
                    value={sp.supplierId}
                    onChange={(e) => handleSupplierPriceSupplierChange(idx, e?.target ? e.target.value : e)}
                    placeholder='Cari supplier...'
                    displayKey='label' valueKey='id'
                    loading={supplierSearchLoading}
                    onSearch={async (q) => { try { await searchSuppliers(q, 1, 20); } catch {} }}
                    showId
                  />
                  <input
                    type='number' step='0.01' min='0'
                    value={sp.harga_pcs}
                    onChange={(e) => handleSupplierPriceChange(idx, 'harga_pcs', e.target.value)}
                    placeholder='Rp'
                    className='w-full rounded-md border border-gray-300 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500'
                  />
                  <input
                    type='text' maxLength={255}
                    value={sp.spesifikasi}
                    onChange={(e) => handleSupplierPriceChange(idx, 'spesifikasi', e.target.value)}
                    placeholder='Opsional'
                    className='w-full rounded-md border border-gray-300 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500'
                  />
                  <button
                    type='button'
                    onClick={() => handleRemoveSupplierPrice(idx)}
                    className='flex items-center justify-center rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500'
                    aria-label={`Hapus supplier ${idx + 1}`}
                  >
                    <TrashIcon className='h-4 w-4' aria-hidden='true' />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </FormSection>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={loading}
        >
          Batal
        </button>
        <button
          type="submit"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={loading}
        >
          {loading ? 'Menyimpan...' : isEditMode ? 'Simpan Perubahan' : 'Buat Item'}
        </button>
      </div>
    </form>
  );
};

export default ItemForm;
