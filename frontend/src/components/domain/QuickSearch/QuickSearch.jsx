import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EMPLOYEES } from '../../../data/dictionaries.js'
import { useAuth } from '../../../context/useAuth.js'
import { useTrip } from '../../../context/useTrip.js'
import Icon from '../../common/Icon/Icon.jsx'
import { formatRequestId } from '../../../utils/format.js'
import {
  SHOW_ANALYTICS_NAV,
  canViewAnalytics,
  canViewDirectory,
  canViewEmployees,
  canViewFilters,
} from '../../../utils/roles.js'
import styles from './QuickSearch.module.css'

const SECTIONS = [
  { title: 'Заявки', icon: 'clipboard', to: '/requests' },
  { title: 'Подборки', icon: 'folder', to: '/collections' },
  { title: 'Справочник', icon: 'book', to: '/directory', visible: canViewDirectory },
  { title: 'Сотрудники', icon: 'users', to: '/employees', visible: canViewEmployees },
  {
    title: 'Аналитика',
    icon: 'chart',
    to: '/analytics',
    visible: (user) => SHOW_ANALYTICS_NAV && canViewAnalytics(user),
  },
  { title: 'История', icon: 'clock', to: '/history' },
  { title: 'Фильтры', icon: 'sliders', to: '/filters', visible: canViewFilters },
  { title: 'Настройки', icon: 'settings', to: '/settings' },
  { title: 'Помощь', icon: 'help', to: '/help' },
]

function matches(query, ...parts) {
  const needle = query.trim().toLowerCase()
  // Пустой запрос не отсеивает: палитра сразу предлагает, куда перейти.
  if (!needle) return true
  return parts.filter(Boolean).some((part) => String(part).toLowerCase().includes(needle))
}

function QuickSearch({ onClose }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { requests, getSavedIds, getCollectionMeta, listManualCollections } = useTrip()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)

  const results = useMemo(() => {
    const groups = []

    const requestItems = requests
      .filter((request) =>
        matches(
          query,
          request.id,
          formatRequestId(request.id),
          request.destinationCityName,
          request.departureCityName,
          request.status,
        ),
      )
      .slice(0, 6)
      .map((request) => ({
        id: `request-${request.id}`,
        icon: 'clipboard',
        title: `${request.destinationCityName} · ${request.departureCityName}`,
        meta: `${formatRequestId(request.id)} · Заявка · ${new Date(request.departureDate).toLocaleDateString('ru-RU')}`,
        to: `/requests/${request.id}`,
      }))
    if (requestItems.length) groups.push({ title: 'Заявки', items: requestItems })

    const requestCollections = requests
      .filter((request) => !getCollectionMeta(request.id)?.deleted)
      .filter(
        (request) =>
          getSavedIds(request.id).length > 0 || Boolean(getCollectionMeta(request.id)),
      )
      .map((request) => ({
        id: `collection-${request.id}`,
        icon: 'folder',
        title: getCollectionMeta(request.id)?.name || request.destinationCityName,
        meta: `Подборка · ${getSavedIds(request.id).length} вариантов`,
        to: `/collections/${request.id}`,
        query: [
          getCollectionMeta(request.id)?.name,
          request.destinationCityName,
          formatRequestId(request.id),
        ],
      }))
      .filter((item) => matches(query, item.title, ...item.query))
      .slice(0, 5)

    const manualCollections = listManualCollections()
      .map((entry) => ({
        id: `manual-collection-${entry.id}`,
        icon: 'folder',
        title: entry.name || 'Подборка без названия',
        meta: entry.note || 'Ручная подборка',
        to: '/collections',
        query: [entry.name, entry.note],
      }))
      .filter((item) => matches(query, item.title, ...item.query))
      .slice(0, 3)

    const collectionItems = [...requestCollections, ...manualCollections].slice(0, 5)
    if (collectionItems.length) groups.push({ title: 'Подборки', items: collectionItems })

    const employeeItems = canViewEmployees(user)
      ? EMPLOYEES.filter((employee) =>
          matches(query, employee.fullName, employee.department, employee.role),
        )
          .slice(0, 5)
          .map((employee) => ({
            id: `employee-${employee.id}`,
            icon: 'users',
            title: employee.fullName,
            meta: `Сотрудник · ${employee.department}`,
            to: '/employees',
          }))
      : []
    if (employeeItems.length) groups.push({ title: 'Сотрудники', items: employeeItems })

    const sectionItems = SECTIONS.filter((section) =>
      section.visible ? section.visible(user) : true,
    )
      .filter((section) => matches(query, section.title))
      .map((section) => ({
        id: `section-${section.to}`,
        icon: section.icon,
        title: section.title,
        meta: 'Раздел',
        to: section.to,
      }))
    if (sectionItems.length) groups.push({ title: 'Разделы', items: sectionItems })

    return groups
  }, [query, requests, getSavedIds, getCollectionMeta, listManualCollections, user])

  const flat = useMemo(() => groupsFlat(results), [results])

  // Палитра монтируется при открытии — состояние свежее; ставим фокус на ввод.
  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 0)
    return () => window.clearTimeout(id)
  }, [])

  const go = (item) => {
    if (!item) return
    onClose()
    navigate(item.to)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((prev) => (flat.length ? (prev + 1) % flat.length : 0))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((prev) => (flat.length ? (prev - 1 + flat.length) % flat.length : 0))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      go(flat[active])
    }
  }

  let index = -1

  return (
    <div className={styles.overlay} onMouseDown={onClose} role="presentation">
      <div
        className={styles.palette}
        role="dialog"
        aria-modal="true"
        aria-label="Быстрый поиск"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.inputRow}>
          <Icon name="search" size="sm" />
          <input
            ref={inputRef}
            className={styles.input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            placeholder="Найти заявку, подборку или сотрудника"
            aria-label="Поиск"
          />
          <span className={styles.kbd}>Esc</span>
        </div>

        <div className={styles.list}>
          {flat.length === 0 ? (
            <div className={styles.empty}>
              По запросу «{query}» ничего не нашлось. Попробуйте направление, номер заявки или ФИО.
            </div>
          ) : (
            results.map((group) => (
              <div key={group.title} className={styles.group}>
                <div className={styles.groupTitle}>{group.title}</div>
                {group.items.map((item) => {
                  index += 1
                  const isActive = index === active
                  return (
                    <button
                      type="button"
                      key={item.id}
                      className={`${styles.item}${isActive ? ` ${styles.itemActive}` : ''}`}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => go(item)}
                    >
                      <span className={styles.itemIcon}>
                        <Icon name={item.icon} size="sm" />
                      </span>
                      <span className={styles.itemText}>
                        <b>{item.title}</b>
                        <span>{item.meta}</span>
                      </span>
                      <Icon name="arrow-right" size="sm" />
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        <div className={styles.footer}>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> выбрать
          </span>
          <span>
            <kbd>Enter</kbd> открыть
          </span>
          <span>
            <kbd>Esc</kbd> закрыть
          </span>
        </div>
      </div>
    </div>
  )
}

function groupsFlat(results) {
  return results.flatMap((group) => group.items)
}

export default QuickSearch
