import { useLocation, useNavigate } from 'react-router-dom'
import Icon from '../../common/Icon/Icon.jsx'
import styles from './FloatingHelp.module.css'

// FAB из прототипа v4: постоянная кнопка помощи в правом нижнем углу.
function FloatingHelp() {
  const navigate = useNavigate()
  const location = useLocation()

  if (location.pathname === '/help' || location.pathname === '/login') return null

  return (
    <div className={styles.fab}>
      <button
        type="button"
        title="Помощь и поддержка"
        aria-label="Помощь и поддержка"
        onClick={() => navigate('/help')}
      >
        <Icon name="help" />
      </button>
    </div>
  )
}

export default FloatingHelp
