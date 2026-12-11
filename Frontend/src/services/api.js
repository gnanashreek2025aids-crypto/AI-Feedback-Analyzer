
import axios from 'axios';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('afa_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;

      if (currentPath !== '/login' && currentPath !== '/register') {
        localStorage.removeItem('afa_token');
        localStorage.removeItem('afa_user');
        window.dispatchEvent(new Event('afa:unauthorized'));
      }
    }

    return Promise.reject(error);
  }
);

export const extractErrorMessage = (
  error,
  fallback = 'Something went wrong. Please try again.'
) => {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (error?.response?.data?.errors?.length) {
    return error.response.data.errors
      .map((e) => e.msg || e.message)
      .join(', ');
  }

  return error?.message || fallback;
};

export default api;
