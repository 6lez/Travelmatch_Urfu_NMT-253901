import Icon from '../Icon/Icon.jsx'
import styles from './EmptyState.module.css'

function EmptyState({
  title,
  description,
  actions,
  hint,
  icon = 'search',
  tone = 'neutral',
  className = '',
}) {
  const classes = [styles.empty, tone === 'danger' ? styles.danger : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes}>
      <div className={styles.art} aria-hidden="true">
        <Icon name={icon} size="lg" />
      </div>
      <h3 className={styles.title}>{title}</h3>
      {description && <p className={styles.description}>{description}</p>}
      {actions && <div className={styles.actions}>{actions}</div>}
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  )
}

export default EmptyState
