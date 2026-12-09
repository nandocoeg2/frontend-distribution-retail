import React, { useEffect, useState } from 'react';
import userService from '@/services/userService';
import toastService from '@/services/toastService';

const getErrorMessage = (error, fallback) =>
  error.response?.data?.error?.message || error.response?.data?.message || fallback;

export default function UserCompanyAccessModal({ user, onClose }) {
  const [companies, setCompanies] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [initial, setInitial] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    userService.getCompanyAccess(user.id).then((data) => {
      if (cancelled) return;
      const ids = new Set(data.filter((company) => company.hasAccess).map((company) => company.id));
      setCompanies(data);
      setSelected(ids);
      setInitial(ids);
    }).catch((err) => {
      if (!cancelled) setError(getErrorMessage(err, 'Gagal memuat akses company.'));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [user.id, attempt]);

  const toggle = (id) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = companies && selected.size === companies.length;
  const toggleAll = () => {
    setSelected(allSelected ? new Set() : new Set(companies.map((company) => company.id)));
  };

  const dirty = companies
    && (selected.size !== initial.size || [...selected].some((id) => !initial.has(id)));

  const save = async (event) => {
    event.preventDefault();
    if (!dirty || saving) return;
    if (selected.size === 0) {
      setError('Pilih minimal satu company.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await userService.setCompanyAccess(user.id, [...selected]);
      toastService.success('Akses company berhasil disimpan.');
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Gagal menyimpan akses company.'));
    } finally {
      setSaving(false);
    }
  };

  const companyLabel = (company) => `${company.nama_perusahaan} (${company.kode_company})`;

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4'>
      <form
        role='dialog'
        aria-modal='true'
        aria-labelledby='user-company-access-title'
        onSubmit={save}
        className='max-h-[90vh] w-full max-w-lg space-y-4 overflow-auto rounded-xl bg-white p-6 shadow-xl'
      >
        <div>
          <h2 id='user-company-access-title' className='text-xl font-bold text-gray-900'>Akses Company</h2>
          <p className='text-sm text-gray-600'>@{user.username}</p>
        </div>
        {loading && <p role='status' className='text-sm text-gray-600'>Memuat akses company…</p>}
        {error && <p role='alert' className='text-sm text-red-700'>{error}</p>}
        {companies && (
          <div>
            <div className='mb-2 flex items-center justify-between'>
              <h3 className='text-sm font-medium text-gray-900'>
                Company yang bisa diakses ({selected.size}/{companies.length})
              </h3>
              <button type='button' onClick={toggleAll} disabled={saving} className='text-sm text-blue-600 hover:underline'>
                {allSelected ? 'Hapus semua' : 'Pilih semua'}
              </button>
            </div>
            <ul className='divide-y divide-gray-100 rounded-md border border-gray-200'>
              {companies.map((company) => (
                <li key={company.id}>
                  <label className='flex cursor-pointer items-center gap-3 px-3 py-2 text-sm text-gray-800 hover:bg-gray-50'>
                    <input
                      type='checkbox'
                      checked={selected.has(company.id)}
                      onChange={() => toggle(company.id)}
                      disabled={saving}
                    />
                    {companyLabel(company)}
                  </label>
                </li>
              ))}
            </ul>
          </div>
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
          {companies && (
            <button type='submit' disabled={!dirty || saving} className='rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50'>
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
