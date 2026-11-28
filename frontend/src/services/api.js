// Resource APIs for the SprintIQ workspace. Every call goes through the shared, authenticated client
// (src/api.js); all data now lives in MongoDB behind Spring Security - nothing is stored in localStorage.
import api from '../api';

export { authApi } from '../api';

// Fields the UI computes locally; they must not be persisted back to the server.
const COMPUTED = ['total', 'done', 'pending', 'progress', 'avatar'];
const strip = (obj) => {
  const copy = { ...obj };
  COMPUTED.forEach((k) => delete copy[k]);
  return copy;
};

export const projectApi = {
  getAll: () => api.get('/projects').then((r) => r.data),
  list: () => api.get('/projects').then((r) => r.data),
  get: (id) => api.get(`/projects/${id}`).then((r) => r.data),
  create: (data) => api.post('/projects', data).then((r) => r.data),
  update: (id, data) => api.put(`/projects/${id}`, strip(data)).then((r) => r.data),
  delete: (id) => api.delete(`/projects/${id}`),
  members: (id) => api.get(`/projects/${id}/members`).then((r) => r.data),
  setMembers: (id, emails) => api.put(`/projects/${id}/members`, { emails }).then((r) => r.data),
};

export const taskApi = {
  getAll: () => api.get('/tasks').then((r) => r.data),
  list: () => api.get('/tasks').then((r) => r.data),
  get: (id) => api.get(`/tasks/${id}`).then((r) => r.data),
  create: (data) => api.post('/tasks', data).then((r) => r.data),
  update: (id, data) => api.put(`/tasks/${id}`, data).then((r) => r.data),
  delete: (id) => api.delete(`/tasks/${id}`),
};

export const sprintApi = {
  getAll: () => api.get('/sprints').then((r) => r.data),
  list: () => api.get('/sprints').then((r) => r.data),
  create: (data) => api.post('/sprints', data).then((r) => r.data),
  delete: (id) => api.delete(`/sprints/${id}`),
};

export default api;

// AI insights (Spring Boot -> internal AI service). Every call is authorized per project on the server.
export const aiApi = {
  risks: (projectId) => api.get(`/ai/projects/${projectId}/risks`).then((r) => r.data),
  workload: (projectId) => api.get(`/ai/projects/${projectId}/workload`).then((r) => r.data),
  priorities: (projectId) => api.get(`/ai/projects/${projectId}/priorities`).then((r) => r.data),
  evaluation: (projectId) => api.get(`/ai/projects/${projectId}/forecast-evaluation`).then((r) => r.data),
  sprintDelay: (sprintId) => api.get(`/ai/sprints/${sprintId}/delay-risk`).then((r) => r.data),
  sprintSummary: (sprintId) => api.get(`/ai/sprints/${sprintId}/summary`).then((r) => r.data),
  ask: (projectId, question) => api.post(`/ai/projects/${projectId}/assistant`, { question }).then((r) => r.data),
};
