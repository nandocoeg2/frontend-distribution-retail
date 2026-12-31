import React, { useEffect, useState } from 'react';
import {
  canOpenDatabaseYear,
  fetchDatabaseYears,
  getDatabaseYear,
  setDatabaseYear,
  switchDatabaseYear,
} from '../../services/databaseYear';
import toastService from '../../services/toastService';

// Tidak tampil selama server hanya punya satu database
const DatabaseYearSelect = ({ authenticated = false, label, className, selectClassName }) => {
  const [years, setYears] = useState([]);
  const [selected, setSelected] = useState(getDatabaseYear() || '');

  useEffect(() => {
    fetchDatabaseYears()
      .then(({ years: available, defaultYear }) => {
        if (!available.length) return;
        setYears(available);
        const stored = getDatabaseYear();
        if (!available.map(String).includes(stored)) {
          setDatabaseYear(defaultYear);
          setSelected(String(defaultYear));
          // Pilihan tersimpan sudah tidak ada di server
          if (stored) window.location.reload();
        }
      })
      .catch((error) => console.error('Failed to load database years:', error));
  }, []);

  if (years.length < 2) return null;

  const handleChange = async (event) => {
    const year = event.target.value;
    try {
      if (authenticated && !(await canOpenDatabaseYear(year))) {
        toastService.error(`Akun Anda tidak bisa membuka data tahun ${year}`);
        return;
      }
      switchDatabaseYear(year);
    } catch (error) {
      console.error('Failed to switch database year:', error);
      toastService.error(`Gagal pindah ke data tahun ${year}`);
    }
  };

  return (
    <label className={className}>
      <span>{label}</span>
      <select value={selected} onChange={handleChange} className={selectClassName}>
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </label>
  );
};

export default DatabaseYearSelect;
