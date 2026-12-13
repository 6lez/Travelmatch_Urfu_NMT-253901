import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../../context/useAuth.js'
import { useTrip } from '../../../context/useTrip.js'
import {
  SHOW_ANALYTICS_NAV,
  canViewAnalytics,
  canViewFilters,
  isAdmin,
  isTravelManager,
} from '../../../utils/roles.js'
import { formatRequestId, getInitials } from '../../../utils/format.js'
import Icon from '../../common/Icon/Icon.jsx'
import styles from './Sidebar.module.css'

const MONTHS = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
]

function collectionName(request) {
  const date = request.departureDate ? new Date(request.departureDate) : null
  if (!date || Number.isNaN(date.getTime())) return request.destinationCityName
  return `${request.destinationCityName} · ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

function Sidebar({ open = false, onClose, onToggle, collapsed = false }) {
  const location = useLocation()
  const { user } = useAuth()
  const { requests, getEmployee, getSavedIds, getCollectionMeta, listManualCollections } = useTrip()
  const currentId = Number(location.pathname.match(/^\/requests\/(\d+)/)?.[1]) || null
  const showAnalytics = SHOW_ANALYTICS_NAV && canViewAnalytics(user)
  const showFilters = canViewFilters(user)
  const showDirectory = isTravelManager(user)
  const showEmployees = isAdmin(user)

  const collectionsCount =
    requests.filter((request) => !getCollectionMeta(request.id)?.deleted && getSavedIds(request.id).length > 0)
      .length + listManualCollections().length

  const linkClass = ({ isActive }) => `${styles.item}${isActive ? ` ${styles.active}` : ''}`

  return (
    <aside
      className={`${styles.panel}${open ? ` ${styles.open}` : ''}${collapsed ? ` ${styles.collapsed}` : ''}`}
      aria-label="Навигация раздела"
    >
      <div className={styles.head}>
        <div>
          <Link to="/requests" className={styles.brandName} onClick={onClose}>
            Travel<span>Match</span>
          </Link>
          <div className={styles.sub}>подбор поездок</div>
        </div>
        <div className={styles.tools}>
          <button
            type="button"
            className={styles.toolsBtn}
            onClick={() => {
              if (window.innerWidth <= 1099) {
                onClose?.()
                return
              }
              onToggle?.()
            }}
            aria-label={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
            title={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
          >
            <Icon name={collapsed ? 'chevron-right' : 'chevron-left'} size="sm" />
          </button>
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.group}>Работа</div>
        <NavLink to="/requests" className={linkClass} end onClick={onClose}>
          <Icon name="clipboard" size="sm" />
          <span className={styles.itemText}>Заявки</span>
          <span className={styles.count}>{requests.length}</span>
        </NavLink>
        <NavLink to="/collections" className={linkClass} onClick={onClose}>
          <Icon name="folder" size="sm" />
          <span className={styles.itemText}>Подборки</span>
          <span className={styles.count}>{collectionsCount}</span>
        </NavLink>
        <NavLink to="/history" className={linkClass} onClick={onClose}>
          <Icon name="clock" size="sm" />
          <span className={styles.itemText}>История изменений</span>
        </NavLink>
        {showAnalytics && (
          <NavLink to="/analytics" className={linkClass} onClick={onClose}>
            <Icon name="chart" size="sm" />
            <span className={styles.itemText}>Аналитика</span>
          </NavLink>
        )}

        <div className={styles.group}>Данные</div>
        {showDirectory && (
          <NavLink to="/directory" className={linkClass} onClick={onClose}>
            <Icon name="book" size="sm" />
            <span className={styles.itemText}>Справочники</span>
          </NavLink>
        )}
        {showEmployees && (
          <NavLink to="/employees" className={linkClass} onClick={onClose}>
            <Icon name="users" size="sm" />
            <span className={styles.itemText}>Сотрудники и роли</span>
          </NavLink>
        )}
        {showFilters && (
          <NavLink to="/filters" className={linkClass} onClick={onClose}>
            <Icon name="filter" size="sm" />
            <span className={styles.itemText}>Фильтры поиска</span>
          </NavLink>
        )}

        <div className={styles.group}>Ещё</div>
        <NavLink to="/settings" className={linkClass} onClick={onClose}>
          <Icon name="settings" size="sm" />
          <span className={styles.itemText}>Настройки</span>
        </NavLink>
        <NavLink to="/help" className={linkClass} onClick={onClose}>
          <Icon name="help" size="sm" />
          <span className={styles.itemText}>Помощь</span>
        </NavLink>

        <div className={styles.group}>Мои заявки</div>
        {requests.map((request) => (
          <NavLink
            key={request.id}
            to={`/requests/${request.id}`}
            end
            onClick={onClose}
            className={({ isActive }) =>
              `${styles.item}${isActive || currentId === request.id ? ` ${styles.active}` : ''}`
            }
          >
            <span className={styles.avatarSm}>
              {getInitials(getEmployee(request.initiatorId)?.fullName ?? '')}
            </span>
            <span className={styles.itemText}>
              {formatRequestId(request.id)} · {request.destinationCityName}
            </span>
            {currentId === request.id && <span className={styles.dot} aria-hidden="true" />}
          </NavLink>
        ))}
        {requests.length === 0 && <p className={styles.hint}>Заявок пока нет.</p>}

        <div style={{ height: 16 }} />

        <div className={styles.group}>Подборки</div>
        {requests
          .filter((request) => {
            const meta = getCollectionMeta(request.id)
            if (meta?.deleted) return false
            return getSavedIds(request.id).length > 0 || Boolean(meta)
          })
          .map((request) => {
            const savedIds = getSavedIds(request.id)
            const meta = getCollectionMeta(request.id)
            return (
              <NavLink
                key={`col-${request.id}`}
                to={`/collections/${request.id}`}
                onClick={onClose}
                className={({ isActive }) => `${styles.item}${isActive ? ` ${styles.active}` : ''}`}
              >
                <Icon name="folder" size="sm" />
                <span className={styles.itemText}>
                  {meta?.name || collectionName(request)}
                </span>
                <span className={styles.count}>{savedIds.length}</span>
              </NavLink>
            )
          })}
        {listManualCollections().map((entry) => (
          <NavLink
            key={`col-${entry.id}`}
            to="/collections"
            onClick={onClose}
            className={({ isActive }) => `${styles.item}${isActive ? ` ${styles.active}` : ''}`}
          >
            <Icon name="folder" size="sm" />
            <span className={styles.itemText}>{entry.name}</span>
            <span className={styles.count}>0</span>
          </NavLink>
        ))}
        {requests.length === 0 && listManualCollections().length === 0 && (
          <p className={styles.hint}>Подборок пока нет.</p>
        )}
      </div>
    </aside>
  )
}

export default Sidebar
