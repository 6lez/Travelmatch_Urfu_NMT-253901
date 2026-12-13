import { useCallback, useEffect, useMemo, useState } from 'react'
import { authApi } from '../api/authApi.js'
import { onAccessTokenChange, refreshAccessToken, setAccessToken } from '../api/client.js'
import { formatApiError } from '../utils/apiErrors.js'
import { AuthContext } from './AuthContext.js'

const ROLE_LABELS = {
  EMPLOYEE: 'Сотрудник',
  MANAGER: 'Руководитель',
  TRAVEL_MANAGER: 'Тревел-менеджер',
  ADMIN: 'Администратор',
}

// DTO FastAPI (first_name/last_name/...) → модель интерфейса (name/surname/...)
function toLocalUser(raw) {
  if (!raw) return null
  return {
    id: raw.id,
    email: raw.email,
    name: raw.first_name ?? '',
    surname: raw.last_name ?? '',
    patronymic: raw.middle_name ?? '',
    department: raw.department ?? '',
    title: raw.position ?? '',
    role: ROLE_LABELS[raw.role] ?? 'Сотрудник',
    roleCode: raw.role,
    emailVerified: Boolean(raw.email_verified),
    isApproved: Boolean(raw.is_approved),
    isActive: Boolean(raw.is_active),
  }
}

function authError(error) {
  return { ok: false, error: formatApiError(error), code: error?.code ?? null }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')

  // Bootstrap: refresh-кука HttpOnly переживает перезагрузку страницы — без неё вход анонимный.
  useEffect(() => {
    let cancelled = false

    refreshAccessToken()
      .then((session) => {
        if (cancelled) return
        setUser(toLocalUser(session?.user ?? null))
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setStatus('ready')
      })

    const unsubscribe = onAccessTokenChange((token) => {
      if (!token && !cancelled) setUser(null)
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  const login = useCallback(async ({ email, password }) => {
    try {
      const session = await authApi.login({ email, password })
      setAccessToken(session.access_token)
      setUser(toLocalUser(session.user))
      return { ok: true }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const register = useCallback(async ({ name, surname, email, password }) => {
    try {
      const created = await authApi.register({
        email,
        password,
        firstName: name,
        lastName: surname,
      })
      // Если backend в dev-режиме вернёт ссылку подтверждения — передаём её на экран /confirm.
      return { ok: true, devLink: created?.dev_verification_url || created?.dev_link || '' }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // даже при недоступном API завершаем локальную сессию
    }
    setAccessToken(null)
    setUser(null)
  }, [])

  const updateProfile = useCallback(
    async (patch) => {
      if (!user) return { ok: false, error: 'Нет активного пользователя.' }
      const payload = {}
      if (patch.name !== undefined) payload.first_name = patch.name
      if (patch.surname !== undefined) payload.last_name = patch.surname
      if (patch.patronymic !== undefined) payload.middle_name = patch.patronymic || null
      if (!Object.keys(payload).length) return { ok: false, error: 'Нет изменений.' }
      try {
        const updated = await authApi.updateProfile(payload)
        setUser(toLocalUser(updated))
        return { ok: true }
      } catch (error) {
        return authError(error)
      }
    },
    [user],
  )

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    try {
      await authApi.changePassword({ currentPassword, newPassword })
      // Сообщение в интерфейсе обещает выход на других устройствах — реально отзываем refresh-сессии.
      try {
        await authApi.logoutOtherSessions()
      } catch {
        // Пароль уже изменён; неудача отзыва сессий не должна отменять результат.
      }
      return { ok: true }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const logoutOtherSessions = useCallback(async () => {
    try {
      await authApi.logoutOtherSessions()
      return { ok: true }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const verifyEmail = useCallback(async (token) => {
    try {
      await authApi.verifyEmail(token)
      return { ok: true }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const resendVerification = useCallback(async (email) => {
    try {
      const sent = await authApi.resendVerification(email)
      return { ok: true, devLink: sent?.dev_verification_url || sent?.dev_link || '' }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const requestPasswordReset = useCallback(async ({ email }) => {
    try {
      await authApi.forgotPassword(email)
      return { ok: true }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const resetPassword = useCallback(async ({ token, newPassword }) => {
    try {
      await authApi.resetPassword({ token, newPassword })
      return { ok: true }
    } catch (error) {
      return authError(error)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
      changePassword,
      logoutOtherSessions,
      verifyEmail,
      resendVerification,
      requestPasswordReset,
      resetPassword,
    }),
    [
      changePassword,
      logoutOtherSessions,
      login,
      logout,
      register,
      requestPasswordReset,
      resendVerification,
      resetPassword,
      status,
      updateProfile,
      user,
      verifyEmail,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
