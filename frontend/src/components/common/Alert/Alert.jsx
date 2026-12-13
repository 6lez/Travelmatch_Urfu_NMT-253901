import Icon from '../Icon/Icon.jsx'
import styles from './Alert.module.css'

const ICONS = {
  error: 'alert-circle',
  warning: 'alert',
  success: 'check-circle',
  info: 'info',
}

const TONES = ['error', 'warning', 'success', 'info']

function Alert({ tone = 'info', title, children, className = '' }) {
  const resolvedTone = TONES.includes(tone) ? tone : 'info'
  const classes = [styles.alert, styles[resolvedTone], className].filter(Boolean).join(' ')

  return (
    <div className={classes} role={resolvedTone === 'error' ? 'alert' : undefined}>
      <Icon className={styles.icon} name={ICONS[resolvedTone]} />
      <div className={styles.content}>
        {title && <b className={styles.title}>{title}</b>}
        {children}
      </div>
    </div>
  )
}

export default Alert
