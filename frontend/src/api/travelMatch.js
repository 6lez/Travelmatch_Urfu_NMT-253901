import { apiDelete, apiGet, apiPatch, apiPost } from './client.js'

// Все методы основного сценария работают только с FastAPI.
export const travelMatchApi = {
  getDirections: () => apiGet('/destinations', { is_active: true, limit: 100 }),

  getEmployees: () => apiGet('/employees', { eligible_only: true, limit: 100 }),

  getRequests: () => apiGet('/trip-requests', { limit: 100 }),
  getRequest: (requestId) => apiGet(`/trip-requests/${requestId}`),
  createRequest: (payload) => apiPost('/trip-requests', payload),

  getOptions: (requestId) => apiGet(`/trip-requests/${requestId}/options`),
  generateOptions: (requestId) => apiPost(`/trip-requests/${requestId}/options`),

  getComparison: (requestId, optionIds) =>
    apiGet(`/trip-requests/${requestId}/comparison`, {
      option_ids: optionIds?.length ? optionIds : undefined,
    }),

  getHistory: (requestId) => apiGet(`/trip-requests/${requestId}/history`, { limit: 100 }),
  getApplicationHistory: () => apiGet('/history', { entity: 'TripApplication', limit: 100 }),

  getApplication: (applicationId) => apiGet(`/applications/${applicationId}`),
  createApplication: (payload) => apiPost('/applications', payload),
  updateApplication: (applicationId, status) =>
    apiPatch(`/applications/${applicationId}`, { status }),

  // Сохранённые варианты пользователя: серверное хранилище вместо localStorage.
  getSavedVariants: (requestId) => apiGet(`/trip-requests/${requestId}/saved-variants`),
  saveVariant: (requestId, optionId) =>
    apiPost(`/trip-requests/${requestId}/saved-variants/${optionId}`),
  unsaveVariant: (requestId, optionId) =>
    apiDelete(`/trip-requests/${requestId}/saved-variants/${optionId}`),
}
