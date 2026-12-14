import { post } from './apiService';
import authService from './authService';

// The access token carries the active company, and several modules (e.g.
// Suppliers) filter by it, so switching must issue a new token.
export const switchCompany = async (company) => {
  const response = await post('/auth/switch-company', { companyId: company.id });
  const { accessToken, company: activeCompany } = response?.data || {};

  if (!accessToken) {
    throw new Error(response?.message || 'Gagal pindah perusahaan');
  }

  authService.saveUserData({ accessToken, company: activeCompany || company });
};
