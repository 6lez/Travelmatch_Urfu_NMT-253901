import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../../context/useAuth.js'
import { useTrip } from '../../../context/useTrip.js'
import {
  SHOW_ANALYTICS_NAV,
  canViewAnalytics,
  canViewDirectory,
  canViewEmployees,
  canViewFilters,
} from '../../../utils/roles.js'
import { getInitials } from '../../../utils/format.js'
import Icon from '../../common/Icon/Icon.jsx'
import styles from './Rail.module.css'

const ITEMS = [
  {
    to: '/requests',
    icon: 'clipboard',
    label: 'Заявки',
    match: /^\/requests(?:\/|$)/,
    exclude: /\/history/,
  },
  { to: '/collections', icon: 'folder', label: 'Подборки', match: /^\/collections/ },
  { to: '/history', icon: 'clock', label: 'История изменений', match: /\/history(?:\/|$)/ },
  {
    to: '/directory',
    icon: 'book',
    label: 'Справочники',
    match: /^\/directory/,
    visible: canViewDirectory,
  },
  {
    to: '/employees',
    icon: 'users',
    label: 'Сотрудники и роли',
    match: /^\/employees/,
    visible: canViewEmployees,
  },
  {
    to: '/analytics',
    icon: 'chart',
    label: 'Аналитика',
    match: /^\/analytics/,
    visible: (user) => SHOW_ANALYTICS_NAV && canViewAnalytics(user),
  },
  {
    to: '/filters',
    icon: 'filter',
    label: 'Фильтры поиска',
    match: /^\/filters/,
    visible: canViewFilters,
  },
]

function Rail() {
  const location = useLocation()
  const { user } = useAuth()
  const { currentEmployee } = useTrip()

  const items = ITEMS.filter((item) => (item.visible ? item.visible(user) : true))

  const isActive = (item) => {
    if (item.exclude?.test(location.pathname)) return false
    return item.match.test(location.pathname)
  }

  return (
    <nav className={styles.rail} aria-label="Разделы приложения">
      <Link to="/requests" className={styles.logo} title="TravelMatch" aria-label="TravelMatch">
        <Icon name="mark" size="lg" />
      </Link>

      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={`${styles.button}${isActive(item) ? ` ${styles.active}` : ''}`}
          title={item.label}
          aria-label={item.label}
        >
          <Icon name={item.icon} />
        </NavLink>
      ))}

      <div className={styles.spacer} />

      <Link
        to="/help"
        className={styles.button}
        title="Помощь"
        aria-label="Помощь"
      >
        <Icon name="help" />
      </Link>
      <NavLink
        to="/settings"
        className={({ isActive: active }) => `${styles.button}${active ? ` ${styles.active}` : ''}`}
        title="Настройки"
        aria-label="Настройки"
      >
        <Icon name="settings" />
      </NavLink>

      {currentEmployee && (
        <Link
          to="/settings"
          className={styles.avatar}
          title={currentEmployee.fullName}
          aria-label="Профиль сотрудника"
        >
          {getInitials(currentEmployee.fullName)}
        </Link>
      )}
    </nav>
  )
}

export default Rail
