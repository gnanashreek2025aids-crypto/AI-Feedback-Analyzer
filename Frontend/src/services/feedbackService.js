import api from './api';

export const getFeedbackList = async (params = {}) => {
  const { data } = await api.get('/feedback', { params });
  return data;
};

export const getFeedbackById = async (id) => {
  const { data } = await api.get(`/feedback/${id}`);
  return data;
};

export const createFeedback = async (payload) => {
  const { data } = await api.post('/feedback', payload);
  return data;
};

export const updateFeedback = async (id, payload) => {
  const { data } = await api.put(`/feedback/${id}`, payload);
  return data;
};

export const deleteFeedback = async (id) => {
  const { data } = await api.delete(`/feedback/${id}`);
  return data;
};

