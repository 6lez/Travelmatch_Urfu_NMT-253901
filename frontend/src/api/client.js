import { API_BASE_URL, API_TIMEOUT_MS } from '../config/api.js'
import { isRetryableError } from '../utils/apiErrors.js'

export class ApiError extends Error {
  constructor(message, { status = 0, code = null, errors = null, requestId = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.errors = errors
    this.requestId = requestId
  }
}

// Access-token живёт только в памяти вкладки; refresh-кука HttpOnly хранит сервер.
let accessToken = null
const tokenListeners = new Set()

export function getAccessToken() {
  return accessToken
}

export function setAccessToken(token) {
  accessToken = token || null
  tokenListeners.forEach((listener) => listener(accessToken))
}

export function onAccessTokenChange(listener) {
  tokenListeners.add(listener)
  return () => tokenListeners.delete(listener)
}

function buildUrl(path, params) {
  const url = new URL(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`)

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    if (Array.isArray(value)) {
      value.forEach((item) => url.searchParams.append(key, String(item)))
      return
    }
    url.searchParams.set(key, String(value))
  })

  return url
}

function readPayload(text) {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return { message: text }
  }
}

function errorFromPayload(payload, status, requestId) {
  const detail = payload?.detail ?? payload
  const isValidationList = Array.isArray(detail)
  const body = typeof detail === 'object' && detail !== null && !isValidationList ? detail : {}
  const errors = isValidationList ? detail : (body.errors ?? payload?.errors ?? null)
  const message =
    body.messageRu ??
    body.message ??
    errors?.[0]?.msg ??
    (typeof detail === 'string' ? detail : null) ??
    (isValidationList ? 'Проверьте данные запроса.' : `Ошибка сервера (${status})`)

  return new ApiError(message, {
    status,
    code: body.code ?? payload?.code ?? null,
    errors,
    requestId,
  })
}

function connectionError(error) {
  if (error?.name === 'AbortError') {
    return new ApiError(
      `Сервер не ответил за ${Math.round(API_TIMEOUT_MS / 1000)} с. Проверьте, что FastAPI запущен.`,
      { code: 'TIMEOUT' },
    )
  }

  return new ApiError(
    `Не удалось соединиться с API ${API_BASE_URL}. Проверьте адрес сервера и настройки CORS.`,
    { code: 'NETWORK' },
  )
}

async function requestOnce(path, { method, body, params, signal, authRetry = true } = {}) {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS)

  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', () => controller.abort(), { once: true })
  }

  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  try {
    const response = await fetch(buildUrl(path, params), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      // refresh/logout читают и ротируют HttpOnly-куку travelmatch_refresh
      credentials: 'include',
      signal: controller.signal,
    })

    const text = await response.text()
    const payload = readPayload(text)

    if (!response.ok) {
      const error = errorFromPayload(payload, response.status, response.headers.get('X-Request-ID'))

      // Истёкший или ещё не выданный access-token: один раз обновляем сессию
      // по refresh-куке и повторяем запрос (кука может уже жить на сервере).
      const canRefresh = response.status === 401 && authRetry && !path.startsWith('/auth/')

      if (canRefresh) {
        try {
          await refreshAccessToken()
        } catch {
          throw error
        }
        return requestOnce(path, { method, body, params, signal, authRetry: false })
      }

      throw error
    }

    return payload
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw connectionError(error)
  } finally {
    window.clearTimeout(timeoutId)
  }
}

let refreshPromise = null

export function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = requestOnce('/auth/refresh', { method: 'POST', authRetry: false })
      .then((session) => {
        setAccessToken(session?.access_token)
        return session
      })
      .catch((error) => {
        setAccessToken(null)
        throw error
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

function waitBeforeRetry(attempt) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 350 * (attempt + 1))
  })
}

export async function apiRequest(path, { method = 'GET', body, params, signal } = {}) {
  // Повтор автоматически применяется только к безопасным GET-запросам:
  // мутации остаются однократными и не создают дубли при двойном клике.
  const maxAttempts = method === 'GET' ? 2 : 1

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await requestOnce(path, { method, body, params, signal })
    } catch (error) {
      const canRetry = attempt < maxAttempts - 1 && !signal?.aborted && isRetryableError(error)
      if (!canRetry) throw error
      await waitBeforeRetry(attempt)
    }
  }

  return null
}

export const apiGet = (path, params) => apiRequest(path, { params })
export const apiPost = (path, body, params) => apiRequest(path, { method: 'POST', body, params })
export const apiPatch = (path, body) => apiRequest(path, { method: 'PATCH', body })
export const apiDelete = (path) => apiRequest(path, { method: 'DELETE' })
