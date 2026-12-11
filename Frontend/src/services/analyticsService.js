import api from './api';

export const getAnalytics = async (params = {}) => {
  const { data } = await api.get('/analytics', { params });
  return data;
};

