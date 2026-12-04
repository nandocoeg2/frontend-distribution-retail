import React, { useEffect, useState } from 'react';
import { getCompanies } from '@/services/companyService';
import toastService from '@/services/toastService';
import userService from '@/services/userService';

const CompanyAccessModal = ({ user, onClose }) => {
  const [companies, setCompanies] = useState([]);
  const [companyId, setCompanyId] = useState('');
  const [adminKey, setAdminKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadCompanies() {
      try {
        const options = [];
        let page = 1;
        let totalPages;
        do {
          const { data } = await getCompanies(page, 100);
          if (cancelled) return;
          options.push(...data.data);
          totalPages = data.pagination.totalPages;
          page += 1;
        } while (page <= totalPages);
        setCompanies(options);
      } catch (err) {
        if (!cancelled) setError(err.message || 'Gagal memuat perusahaan.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadCompanies();
    return () => { cancelled = true; };
  }, []);

  const save = async (event) => {
    event.preventDefault();
    if (saving || !companyId || !adminKey) return;
    const selectedCompany = companies.find(company => company.id === companyId);
    setSaving(true);
    setError('');
    try {
      await userService.grantCompanyAccess(user.id, companyId, adminKey);
      toastService.success(`Akses @${user.username} ke ${selectedCompany.nama_perusahaan} aktif.`);
      onClose();
    } catch (err) {
      const response = err.response;
      setError(response?.status === 403
        ? 'Akses ditolak. Periksa akun super admin dan kunci administrasi.'
        : response?.data?.message || err.message || 'Gagal menambahkan akses.');
    } finally {
      setAdminKey('');
      setSaving(false);
    }
  };

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4'>
      <form
        role='dialog'
        aria-modal='true'
        aria-labelledby='company-access-title'
        className='w-full max-w-md space-y-4 rounded-lg bg-white p-5 shadow-xl'
        onSubmit={save}
      >
        <h2 id='company-access-title' className='text-lg font-semibold'>
          Akses Perusahaan untuk @{user.username}
        </h2>
        <label className='block text-sm'>
          Perusahaan
          <select
            required
            value={companyId}
            onChange={event => setCompanyId(event.target.value)}
            disabled={loading || saving}
            className='mt-1 block w-full rounded border border-gray-300 p-2'
          >
            <option value=''>{loading ? 'Memuat perusahaan…' : 'Pilih perusahaan'}</option>
            {companies.map(company => (
              <option key={company.id} value={company.id}>
                {company.nama_perusahaan} ({company.kode_company})
              </option>
            ))}
          </select>
        </label>
        <label className='block text-sm'>
          Kunci administrasi
          <input
            required
            type='password'
            autoComplete='off'
            value={adminKey}
            onChange={event => setAdminKey(event.target.value)}
            disabled={saving}
            className='mt-1 block w-full rounded border border-gray-300 p-2'
          />
        </label>
        {error && <p role='alert' className='text-sm text-red-700'>{error}</p>}
        <div className='flex justify-end gap-2'>
          <button type='button' onClick={onClose} disabled={saving} className='rounded border px-3 py-2 text-sm'>
            Batal
          </button>
          <button
            type='submit'
            disabled={loading || saving || !companyId || !adminKey}
            className='rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50'
          >
            {saving ? 'Menyimpan…' : 'Simpan akses'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CompanyAccessModal;
