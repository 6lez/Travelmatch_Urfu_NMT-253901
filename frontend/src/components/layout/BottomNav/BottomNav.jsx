import { NavLink } from 'react-router-dom'
import Icon from '../../common/Icon/Icon.jsx'
import styles from './BottomNav.module.css'

const ITEMS = [
  { to: '/requests', icon: 'list', label: 'Заявки' },
  { to: '/collections', icon: 'folder', label: 'Подборки' },
  { to: '/requests/new', icon: 'plus', label: 'Создать' },
  { to: '/history', icon: 'clock', label: 'История' },
]

function BottomNav() {
  return (
    <nav className={styles.bottomnav} aria-label="Мобильная навигация">
      {ITEMS.map((item) => (
        <NavLink
          key={item.label}
          to={item.to}
          className={({ isActive }) => (isActive ? `${styles.item} ${styles.active}` : styles.item)}
        >
          <Icon name={item.icon} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export default BottomNav
