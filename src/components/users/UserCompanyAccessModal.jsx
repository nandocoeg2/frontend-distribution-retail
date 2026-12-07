import React, { useEffect, useState } from 'react';
import userService from '@/services/userService';
import toastService from '@/services/toastService';

const getErrorMessage = (error, fallback) =>
  error.response?.data?.error?.message || error.response?.data?.message || fallback;

export default function UserCompanyAccessModal({ user, onClose }) {
  const [companies, setCompanies] = useState(null);
  const [companyId, setCompanyId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    userService.getCompanyAccess(user.id).then((data) => {
      if (!cancelled) setCompanies(data);
    }).catch((err) => {
      if (!cancelled) setError(getErrorMessage(err, 'Gagal memuat akses company.'));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [user.id, attempt]);

  const grantAccess = async (event) => {
    event.preventDefault();
    if (!companyId || saving) return;
    setSaving(true);
    setError('');
    try {
      await userService.grantCompanyAccess(user.id, companyId);
      setCompanies((current) => current.map((company) =>
        company.id === companyId ? { ...company, hasAccess: true } : company
      ));
      setCompanyId('');
      toastService.success('Akses company berhasil ditambahkan.');
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menambahkan akses company.'));
    } finally {
      setSaving(false);
    }
  };

  const assigned = companies?.filter((company) => company.hasAccess) ?? [];
  const available = companies?.filter((company) => !company.hasAccess) ?? [];
  const companyLabel = (company) => `${company.nama_perusahaan} (${company.kode_company})`;

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4'>
      <form
        role='dialog'
        aria-modal='true'
        aria-labelledby='user-company-access-title'
        onSubmit={grantAccess}
        className='max-h-[90vh] w-full max-w-lg space-y-4 overflow-auto rounded-xl bg-white p-6 shadow-xl'
      >
        <div>
          <h2 id='user-company-access-title' className='text-xl font-bold text-gray-900'>Akses Company</h2>
          <p className='text-sm text-gray-600'>@{user.username}</p>
        </div>
        {loading && <p role='status' className='text-sm text-gray-600'>Memuat akses company…</p>}
        {error && <p role='alert' className='text-sm text-red-700'>{error}</p>}
        {companies && (
          <>
            <div>
              <h3 className='text-sm font-medium text-gray-900'>Company yang bisa diakses</h3>
              {assigned.length > 0 ? (
                <ul className='mt-1 list-disc space-y-1 pl-5 text-sm text-gray-700'>
                  {assigned.map((company) => <li key={company.id}>{companyLabel(company)}</li>)}
                </ul>
              ) : (
                <p className='text-sm text-gray-600'>Belum ada akses company.</p>
              )}
            </div>
            {available.length > 0 && (
              <div>
                <label htmlFor='access-company' className='mb-1 block text-sm font-medium text-gray-900'>
                  Pilih company
                </label>
                <select
                  id='access-company'
                  value={companyId}
                  onChange={(event) => setCompanyId(event.target.value)}
                  disabled={saving}
                  className='w-full rounded-md border border-gray-300 px-3 py-2 text-sm'
                >
                  <option value=''>Pilih company</option>
                  {available.map((company) => (
                    <option key={company.id} value={company.id}>{companyLabel(company)}</option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}
        <div className='flex justify-end gap-2 border-t border-gray-200 pt-4'>
          <button type='button' onClick={onClose} disabled={saving} className='rounded border px-3 py-2 text-sm'>
            Tutup
          </button>
          {!companies && !loading && (
            <button type='button' onClick={() => {
              setError('');
              setLoading(true);
              setAttempt((current) => current + 1);
            }} className='rounded border px-3 py-2 text-sm'>
              Coba lagi
            </button>
          )}
          {available.length > 0 && (
            <button type='submit' disabled={!companyId || saving} className='rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50'>
              {saving ? 'Menyimpan…' : 'Tambah Akses'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
