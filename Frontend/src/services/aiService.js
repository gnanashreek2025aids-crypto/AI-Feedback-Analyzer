import api from './api';

export const analyzeFeedback = async (payload) => {
  const { data } = await api.post('/ai/analyze', payload);
  return data;
};

export const getAiSummary = async (params = {}) => {
  const { data } = await api.get('/ai/summary', { params });
  return data;
};

