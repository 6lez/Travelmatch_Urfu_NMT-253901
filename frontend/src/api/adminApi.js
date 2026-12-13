import { apiGet, apiPatch } from './client.js'

// Администрирование пользователей: доступно только роли ADMIN (проверка на сервере).
export const adminApi = {
  listUsers: ({ role, pending, q, limit = 100, offset = 0 } = {}) =>
    apiGet('/admin/users', {
      ...(role ? { role } : {}),
      ...(pending === undefined ? {} : { pending }),
      ...(q ? { q } : {}),
      limit,
      offset,
    }),

  listPending: () => apiGet('/admin/users/pending'),

  setApproval: (userId, isApproved) =>
    apiPatch(`/admin/users/${userId}/approval`, { is_approved: Boolean(isApproved) }),

  setRole: (userId, role) => apiPatch(`/admin/users/${userId}/role`, { role }),

  setStatus: (userId, isActive) =>
    apiPatch(`/admin/users/${userId}/status`, { is_active: Boolean(isActive) }),
}
