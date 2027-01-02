import axios from 'axios';
import authService from './authService';

const API_BASE_URL = `${process.env.BACKEND_BASE_URL}api/v1`;

class UserService {
  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        accept: 'application/json',
        'Content-Type': 'application/json',
      },
      withCredentials: true,
    });

    // Add a request interceptor to include the auth token
    this.api.interceptors.request.use((config) => {
      const token = authService.getToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Access token kedaluwarsa: perbarui diam-diam lalu ulangi sekali.
    this.api.interceptors.response.use(undefined, async (error) => {
      const { config, response } = error;
      if (response?.status === 401 && config && !config._retried && authService.getRefreshToken()) {
        config._retried = true;
        try {
          await authService.refreshAccessToken();
        } catch (refreshError) {
          throw error; // sesi benar-benar habis
        }
        return this.api(config);
      }
      throw error;
    });
  }

  async getAllUsers(page = 1, limit = 10) {
    try {
      const response = await this.api.get(`/users?page=${page}&limit=${limit}`);
      return {
        data: response.data.data.data, // API mengembalikan data dalam format: {success: true, data: {data: [...], pagination: {...}}}
        pagination: response.data.data.pagination
      };
    } catch (error) {
      console.error('Error fetching users:', error);
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw error;
    }
  }

  async searchUsers(query, page = 1, limit = 10) {
    try {
      const url = `/users/search?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`;
      const response = await this.api.get(url);
      return {
        data: response.data.data.data, // API mengembalikan data dalam format: {success: true, data: {data: [...], pagination: {...}}}
        pagination: response.data.data.pagination,
        searchQuery: query
      };
    } catch (error) {
      console.error('Error searching users:', error);
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw error;
    }
  }

  async getUserById(id) {
    try {
      const response = await this.api.get(`/users/${id}`);
      return response.data.data;
    } catch (error) {
      console.error(`Error fetching user with id ${id}:`, error);
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw error;
    }
  }

  async getCompanyAccess(id) {
    const response = await this.api.get(`/users/${id}/companies`);
    return response.data.data;
  }

  async grantCompanyAccess(id, companyId) {
    await this.api.post(`/users/${id}/companies`, { companyId });
  }

  async getMyCompanies() {
    const response = await this.api.get('/users/me/companies');
    return response.data.data;
  }

  async setCompanyAccess(id, companyIds) {
    await this.api.put(`/users/${id}/companies`, { companyIds });
  }

  // Error axios diteruskan apa adanya supaya status & pesan backend tetap terbaca di form.
  async createUser(userData) {
    const response = await this.api.post('/users', userData);
    return response.data.data;
  }

  async updateUser(id, userData) {
    const response = await this.api.put(`/users/${id}`, userData);
    return response.data.data;
  }

  async deleteUser(id) {
    try {
      const response = await this.api.delete(`/users/${id}`);
      return response.data.data;
    } catch (error) {
      console.error(`Error deleting user with id ${id}:`, error);
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw error;
    }
  }
}

export default new UserService();
