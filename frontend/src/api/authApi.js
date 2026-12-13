import { apiRequest } from './client.js'

// Эндпоинты авторизации и профиля (контракт: ПО/backend/Project vs/AUTH_API_CONTRACT.md)
export const authApi = {
  register: ({ email, password, firstName, lastName, middleName }) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: {
        email,
        password,
        first_name: firstName,
        last_name: lastName,
        ...(middleName ? { middle_name: middleName } : {}),
      },
    }),

  login: ({ email, password }) =>
    apiRequest('/auth/login', { method: 'POST', body: { email, password } }),

  logout: () => apiRequest('/auth/logout', { method: 'POST' }),

  me: () => apiRequest('/users/me'),

  updateProfile: (patch) => apiRequest('/users/me', { method: 'PATCH', body: patch }),

  changePassword: ({ currentPassword, newPassword }) =>
    apiRequest('/users/me/change-password', {
      method: 'POST',
      body: { current_password: currentPassword, new_password: newPassword },
    }),

  logoutOtherSessions: () => apiRequest('/auth/logout-other-sessions', { method: 'POST' }),

  verifyEmail: (token) =>
    apiRequest('/auth/verify-email', { method: 'POST', body: { token } }),

  resendVerification: (email) =>
    apiRequest('/auth/resend-verification', { method: 'POST', body: { email } }),

  forgotPassword: (email) => apiRequest('/auth/forgot-password', { method: 'POST', body: { email } }),

  resetPassword: ({ token, newPassword }) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { token, new_password: newPassword },
    }),
}

// 403-коды, которые login/current_user возвращает до выдачи токена.
export const ACCOUNT_STATES = {
  EMAIL_NOT_VERIFIED: 'EMAIL_NOT_VERIFIED',
  ACCOUNT_NOT_APPROVED: 'ACCOUNT_NOT_APPROVED',
  ACCOUNT_INACTIVE: 'ACCOUNT_INACTIVE',
  FORBIDDEN: 'FORBIDDEN',
}
