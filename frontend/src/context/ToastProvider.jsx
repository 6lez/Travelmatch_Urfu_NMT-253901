import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../components/common/Icon/Icon.jsx'
import { ToastContext } from './ToastContext.js'
import styles from './ToastProvider.module.css'

const DURATION = 3600
const ICONS = {
  info: 'info',
  success: 'check-circle',
  error: 'alert-circle',
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextId = useRef(0)
  const timers = useRef(new Map())

  const removeToast = useCallback((id) => {
    const timer = timers.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timers.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback(
    (message, tone = 'info') => {
      nextId.current += 1
      const id = nextId.current
      const resolvedTone = ICONS[tone] ? tone : 'info'

      setToasts((prev) => [...prev.slice(-3), { id, message, tone: resolvedTone }])

      const timer = setTimeout(() => removeToast(id), DURATION)
      timers.current.set(id, timer)

      return id
    },
    [removeToast],
  )

  useEffect(() => {
    const activeTimers = timers.current
    return () => {
      activeTimers.forEach((timer) => clearTimeout(timer))
      activeTimers.clear()
    }
  }, [])

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className={styles.toasts} aria-live="polite" aria-atomic="false">
          {toasts.map((item) => (
            <div
              key={item.id}
              className={`${styles.toast}${item.tone === 'info' ? '' : ` ${styles[item.tone]}`}`}
              role={item.tone === 'error' ? 'alert' : 'status'}
            >
              <Icon className={styles.icon} name={ICONS[item.tone]} size="sm" />
              <span className={styles.message}>{item.message}</span>
              <button
                type="button"
                className={styles.close}
                onClick={() => removeToast(item.id)}
                aria-label="Закрыть уведомление"
              >
                <Icon name="close" size="sm" />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  )
}
