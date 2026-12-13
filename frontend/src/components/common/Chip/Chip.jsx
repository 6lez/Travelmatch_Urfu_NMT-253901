import Icon from '../Icon/Icon.jsx'
import styles from './Chip.module.css'

function Chip({ children, icon, action = false, muted = false, onClick, className = '' }) {
  const classes = [styles.chip, muted ? styles.muted : '', action ? styles.action : '', className]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      {icon && <Icon name={icon} size="sm" />}
      {children}
    </>
  )

  if (action) {
    return (
      <button type="button" className={classes} onClick={onClick}>
        {content}
      </button>
    )
  }

  return <span className={classes}>{content}</span>
}

export default Chip
