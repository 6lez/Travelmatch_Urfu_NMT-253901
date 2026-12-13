import styles from './Badge.module.css'

const TONES = ['neutral', 'brand', 'success', 'warning', 'danger', 'selected', 'outline']

function Badge({ children, tone = 'neutral', dot = false, className = '' }) {
  const resolvedTone = TONES.includes(tone) ? tone : 'neutral'
  const classes = [styles.badge, styles[resolvedTone], className].filter(Boolean).join(' ')

  return (
    <span className={classes}>
      {dot && <span className={styles.dot} aria-hidden="true" />}
      {children}
    </span>
  )
}

export default Badge
