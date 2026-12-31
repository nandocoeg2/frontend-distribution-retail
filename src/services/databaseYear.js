// Pilihan database per tahun. Disimpan di perangkat dan dikirim ke backend
// lewat header x-db-year pada setiap request (lihat companyAccessGuard).

const STORAGE_KEY = 'dbYear';

export const getDatabaseYear = () => localStorage.getItem(STORAGE_KEY);

export const setDatabaseYear = (year) => localStorage.setItem(STORAGE_KEY, String(year));

export const fetchDatabaseYears = async () => {
  const response = await fetch(`${process.env.BACKEND_BASE_URL}api/v1/database-years`);
  // Backend lama belum punya endpoint ini
  if (!response.ok) return { years: [], defaultYear: null };
  return (await response.json()).data;
};

// Muat ulang penuh supaya tidak ada data tahun sebelumnya yang tersisa di layar
export const switchDatabaseYear = (year) => {
  setDatabaseYear(year);
  sessionStorage.clear();
  window.location.reload();
};

// User bisa saja belum ada di database tahun tujuan (dibuat sesudah disalin)
export const canOpenDatabaseYear = async (year) => {
  const response = await fetch(`${process.env.BACKEND_BASE_URL}api/v1/users/me/companies`, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem('token')}`,
      'x-db-year': String(year),
    },
  });
  return response.ok;
};
