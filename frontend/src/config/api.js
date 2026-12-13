// Адрес FastAPI вынесен в конфигурацию сборки.
// Для переопределения создайте .env.local: VITE_API_URL=https://example.com/api
const configuredUrl = import.meta.env.VITE_API_URL?.trim()

export const API_BASE_URL = (configuredUrl || 'http://localhost:8000').replace(/\/+$/, '')

export const API_TIMEOUT_MS = 15000
