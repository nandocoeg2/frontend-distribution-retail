import React from 'react';

const CompanyAccessChecklist = ({ companies, selected, onToggle, onToggleAll, loading, error, disabled }) => {
  const allSelected = companies && companies.length > 0 && selected.size === companies.length;

  return (
    <div>
      <div className='mb-2 flex items-center justify-between'>
        <span className='block text-sm font-medium text-gray-700'>
          Akses Company{companies ? ` (${selected.size}/${companies.length})` : ''}
        </span>
        {companies && companies.length > 0 && (
          <button
            type='button'
            onClick={onToggleAll}
            disabled={disabled}
            className='text-sm text-blue-600 hover:underline disabled:opacity-50'
          >
            {allSelected ? 'Hapus semua' : 'Pilih semua'}
          </button>
        )}
      </div>
      {loading && <p role='status' className='text-sm text-gray-600'>Memuat akses company…</p>}
      {error && <p role='alert' className='text-sm text-red-700'>{error}</p>}
      {companies && (
        <ul className='max-h-48 divide-y divide-gray-100 overflow-y-auto rounded-md border border-gray-200'>
          {companies.map((company) => (
            <li key={company.id}>
              <label className='flex cursor-pointer items-center gap-3 px-3 py-2 text-sm text-gray-800 hover:bg-gray-50'>
                <input
                  type='checkbox'
                  checked={selected.has(company.id)}
                  onChange={() => onToggle(company.id)}
                  disabled={disabled}
                  className='h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500'
                />
                {company.nama_perusahaan} ({company.kode_company})
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CompanyAccessChecklist;
