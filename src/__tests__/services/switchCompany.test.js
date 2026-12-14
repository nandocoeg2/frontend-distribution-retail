import { describe, it, expect, vi, beforeEach } from 'vitest';
import { post } from '../../services/apiService';
import { switchCompany } from '../../services/switchCompany';

vi.mock('../../services/apiService', () => ({ post: vi.fn() }));

const oldCompany = { id: 'bjm', nama_perusahaan: 'BJM' };
const newCompany = { id: 'doven', nama_perusahaan: 'DOVEN' };

describe('switchCompany', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('token', 'token-bjm');
    localStorage.setItem('company', JSON.stringify(oldCompany));
  });

  it('stores the token issued for the selected company', async () => {
    post.mockResolvedValue({ success: true, data: { accessToken: 'token-doven', company: newCompany } });

    await switchCompany(newCompany);

    expect(post).toHaveBeenCalledWith('/auth/switch-company', { companyId: 'doven' });
    expect(localStorage.getItem('token')).toBe('token-doven');
    expect(JSON.parse(localStorage.getItem('company'))).toEqual(newCompany);
  });

  it('keeps the previous company when the server refuses', async () => {
    post.mockRejectedValue(new Error('User is not registered to this company.'));

    await expect(switchCompany(newCompany)).rejects.toThrow('not registered');
    expect(localStorage.getItem('token')).toBe('token-bjm');
    expect(JSON.parse(localStorage.getItem('company'))).toEqual(oldCompany);
  });
});
