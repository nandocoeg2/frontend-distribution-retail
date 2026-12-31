import axios from 'axios';
import toastService from './toastService';
import authService from './authService';
import { getDatabaseYear } from './databaseYear';

// Global handling for "active company was revoked" (HTTP 403 from the backend
// auth middleware). Installed once, before any service is created, so it covers
// every axios instance (axios.create is wrapped) and every window.fetch call.

const REVOKED_PATTERN = /akses ke perusahaan/i;
const MY_COMPANIES_PATH = '/users/me/companies';

const apiBase = () => `${process.env.BACKEND_BASE_URL}api/v1`;
const nativeFetch = typeof window !== 'undefined' && window.fetch ? window.fetch.bind(window) : null;

export const forceLogout = (message) => {
  authService.clearUserData();
  window.dispatchEvent(new Event('auth:logout'));
  if (!window.location.hash.includes('#/login')) {
    window.location.hash = '#/login';
  }
  toastService.error(message);
};

let recovery = null;

export const recoverFromRevokedCompany = () => {
  if (!recovery) {
    recovery = (async () => {
      try {
        const res = await nativeFetch(`${apiBase()}${MY_COMPANIES_PATH}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        if (!res.ok) throw new Error(`Status ${res.status}`);
        const body = await res.json();
        const available = Array.isArray(body?.data) ? body.data : [];
        if (available.length === 0) {
          forceLogout('Akses company Anda telah dicabut. Hubungi administrator.');
          return;
        }
        localStorage.setItem('company', JSON.stringify(available[0]));
        toastService.error(`Akses ke company sebelumnya dicabut. Beralih ke ${available[0].nama_perusahaan}.`);
        window.dispatchEvent(new Event('company:updated'));
        setTimeout(() => window.location.reload(), 800);
      } catch (e) {
        // Could not recover; callers still receive their original error.
        recovery = null;
      }
    })();
  }
  return recovery;
};

const isCompanyRevokedMessage = (payload) => {
  if (!payload) return false;
  try {
    return REVOKED_PATTERN.test(typeof payload === 'string' ? payload : JSON.stringify(payload));
  } catch (e) {
    return false;
  }
};

const readBody = async (data) => {
  // responseType 'blob' (downloads/exports) delivers errors as Blob.
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return data.text().catch(() => '');
  }
  return data;
};

const axiosRejected = async (error) => {
  const response = error?.response;
  const url = error?.config?.url || '';
  if (response?.status === 403 && !url.includes(MY_COMPANIES_PATH)) {
    if (isCompanyRevokedMessage(await readBody(response.data))) {
      await recoverFromRevokedCompany();
    }
  }
  return Promise.reject(error);
};

const addDatabaseYear = (config) => {
  const year = getDatabaseYear();
  if (year) config.headers['x-db-year'] = year;
  return config;
};

// Hanya untuk request ke backend sendiri, tanpa menimpa header yang sudah diisi
const withDatabaseYear = ([input, init]) => {
  const year = getDatabaseYear();
  const url = typeof input === 'string' ? input : input?.url || String(input);
  if (!year || !url.startsWith(apiBase())) return [input, init];

  const headers = new Headers(init?.headers || input?.headers);
  if (!headers.has('x-db-year')) headers.set('x-db-year', year);
  return [input, { ...init, headers }];
};

const attach = (instance) => {
  instance.interceptors.request.use(addDatabaseYear);
  instance.interceptors.response.use((response) => response, axiosRejected);
  return instance;
};

export const installCompanyAccessGuard = () => {
  if (typeof window === 'undefined' || window.__companyAccessGuardInstalled) return;
  window.__companyAccessGuardInstalled = true;

  // Default axios instance + every instance created from now on.
  attach(axios);
  const originalCreate = axios.create.bind(axios);
  axios.create = (...args) => attach(originalCreate(...args));

  // Native fetch used by many services.
  if (nativeFetch) {
    window.fetch = async (...args) => {
      const response = await nativeFetch(...withDatabaseYear(args));
      if (response.status === 403) {
        const target = typeof args[0] === 'string' ? args[0] : args[0]?.url || '';
        if (!target.includes(MY_COMPANIES_PATH)) {
          const text = await response.clone().text().catch(() => '');
          if (isCompanyRevokedMessage(text)) await recoverFromRevokedCompany();
        }
      }
      return response;
    };
  }
};

installCompanyAccessGuard();
