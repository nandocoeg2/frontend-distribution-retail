import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('companyAccessGuard', () => {
  let originalFetch;

  beforeEach(() => {
    vi.resetModules();
    delete window.__companyAccessGuardInstalled;
    originalFetch = window.fetch;
    localStorage.clear();
    localStorage.setItem('token', 't');
    localStorage.setItem('company', JSON.stringify({ id: 'old', nama_perusahaan: 'Old' }));
  });

  afterEach(() => {
    window.fetch = originalFetch;
    vi.useRealTimers();
  });

  const revoked = (status = 403) => ({
    ok: false,
    status,
    clone() { return this; },
    text: async () => JSON.stringify({ message: 'Anda tidak memiliki akses ke perusahaan ini.' }),
    json: async () => ({}),
  });

  it('switches to another accessible company when a fetch call reports a revoked company', async () => {
    vi.useFakeTimers();
    const reload = vi.fn();
    Object.defineProperty(window, 'location', { value: { ...window.location, reload, hash: '' }, writable: true });
    const mock = vi.fn(async (url) => {
      if (String(url).includes('/users/me/companies')) {
        return { ok: true, status: 200, json: async () => ({ data: [{ id: 'new', nama_perusahaan: 'New' }] }) };
      }
      return revoked();
    });
    window.fetch = mock;
    await import('@/services/companyAccessGuard');

    const res = await window.fetch('http://x/api/v1/items');
    expect(res.status).toBe(403);
    expect(JSON.parse(localStorage.getItem('company')).id).toBe('new');
    vi.advanceTimersByTime(1000);
    expect(reload).toHaveBeenCalled();
  });

  it('logs out when no company is left', async () => {
    window.fetch = vi.fn(async (url) => {
      if (String(url).includes('/users/me/companies')) {
        return { ok: true, status: 200, json: async () => ({ data: [] }) };
      }
      return revoked();
    });
    await import('@/services/companyAccessGuard');

    await window.fetch('http://x/api/v1/items');
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('company')).toBeNull();
  });

  it('ignores unrelated 403 responses', async () => {
    const mock = vi.fn(async () => ({
      ok: false, status: 403,
      clone() { return this; },
      text: async () => '{"message":"Forbidden"}',
    }));
    window.fetch = mock;
    await import('@/services/companyAccessGuard');

    await window.fetch('http://x/api/v1/items');
    expect(mock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('token')).toBe('t');
  });
});
