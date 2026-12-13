import { useCallback, useEffect, useMemo, useState } from 'react'

import { NotificationsContext } from './NotificationsContext.js'

const STORAGE_KEY = 'tm.notifications.v1'

// Демо-список v4: бэкенд не отдаёт уведомления, поэтому храним их локально,
// а состояние прочитанности сохраняем между сессиями.
const SEED = [
  {
    id: 'n1',
    title: 'Вариант V-101 сохранён в подборку',
    meta: 'Подборка «Петербург · ноябрь 2026» · 5 минут назад',
    icon: 'bookmark',
  },
  {
    id: 'n2',
    title: 'Подбор завершён: 4 варианта',
    meta: 'Заявка TM-0001 · 7 ноября, 16:58',
    icon: 'search',
  },
  {
    id: 'n3',
    title: 'Напоминание о согласовании',
    meta: 'Заявка TM-0001 ждёт выбора варианта до 10.11.2026',
    icon: 'clock',
  },
]

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { readIds: [] }
    const parsed = JSON.parse(raw)
    return { readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [] }
  } catch {
    return { readIds: [] }
  }
}

export function NotificationsProvider({ children }) {
  const [readIds, setReadIds] = useState(() => loadState().readIds)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ readIds }))
    } catch {
      // Приватный режим — список прочитанного просто не сохранится.
    }
  }, [readIds])

  const unreadCount = SEED.filter((item) => !readIds.includes(item.id)).length

  const toggle = useCallback(() => setOpen((prev) => !prev), [])
  const close = useCallback(() => setOpen(false), [])
  const markRead = useCallback((id) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }, [])
  const markAllRead = useCallback(() => setReadIds(SEED.map((item) => item.id)), [])

  const value = useMemo(
    () => ({
      items: SEED.map((item) => ({ ...item, read: readIds.includes(item.id) })),
      unreadCount,
      open,
      toggle,
      close,
      markRead,
      markAllRead,
    }),
    [readIds, unreadCount, open, toggle, close, markRead, markAllRead],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}
