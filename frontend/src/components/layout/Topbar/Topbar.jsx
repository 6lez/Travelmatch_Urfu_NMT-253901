import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../context/useAuth.js'
import { useNotifications } from '../../../context/useNotifications.js'
import { useToast } from '../../../context/useToast.js'
import { canViewFilters } from '../../../utils/roles.js'
import Icon from '../../common/Icon/Icon.jsx'
import styles from './Topbar.module.css'

function initials(user) {
  const a = (user?.surname || '').trim()[0] || ''
  const b = (user?.name || '').trim()[0] || ''
  return (a + b || 'U').toUpperCase()
}

function shortName(user) {
  if (!user) return ''
  const firstInitial = user.name?.trim()?.[0]
  const patronymicInitial = user.patronymic?.trim()?.[0]
  const tail = [firstInitial ? `${firstInitial}.` : '', patronymicInitial ? `${patronymicInitial}.` : '']
    .filter(Boolean)
    .join('')
  return `${user.surname || ''} ${tail}`.trim() || user.email || ''
}

function Topbar({ onMenu, onToggleSidebar, sidebarCollapsed = false, onOpenSearch }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const { unreadCount, toggle: toggleNotifications } = useNotifications()

  const handleMenuClick = () => {
    if (sidebarCollapsed && onToggleSidebar && window.innerWidth > 1099) {
      onToggleSidebar()
      return
    }
    onMenu?.()
  }

  return (
    <header className={styles.topbar}>
      <button
        type="button"
        className={`${styles.iconButton} ${styles.burger}${sidebarCollapsed ? ` ${styles.burgerVisible}` : ''}`}
        onClick={handleMenuClick}
        aria-label={sidebarCollapsed ? 'Развернуть панель' : 'Открыть навигацию'}
        title={sidebarCollapsed ? 'Развернуть панель' : 'Открыть навигацию'}
      >
        <Icon name="menu" />
      </button>

      <button
        type="button"
        className={styles.search}
        onClick={onOpenSearch}
        aria-label="Найти заявку, подборку или сотрудника"
      >
        <Icon name="search" size="sm" />
        <span className={styles.searchText}>Найти заявку, подборку или сотрудника</span>
        <span className={styles.kbd}>⌘K</span>
      </button>

      <span className={styles.spacer} />

      <div className={styles.right}>
        {canViewFilters(user) && (
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Фильтры"
            title="Фильтры"
            onClick={() => navigate('/filters')}
          >
            <Icon name="filter" />
          </button>
        )}
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Приложения"
          title="Приложения"
          onClick={() => toast('Приложения: демо-режим')}
        >
          <Icon name="apps" />
        </button>
        <button
          type="button"
          className={styles.iconButton}
          aria-label={unreadCount ? `Уведомления, непрочитанных: ${unreadCount}` : 'Уведомления'}
          title="Уведомления"
          onClick={toggleNotifications}
        >
          <Icon name="bell" />
          {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
        </button>

        {user && (
          <button type="button" className={styles.user} onClick={() => navigate('/settings')} title="Настройки профиля">
            <div className={styles.avatar}>{initials(user)}</div>
            <span className={styles.userName}>{shortName(user)}</span>
            <Icon name="chevron-right" size="sm" />
          </button>
        )}
      </div>
    </header>
  )
}

export default Topbar
