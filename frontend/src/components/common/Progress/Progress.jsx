import styles from './Progress.module.css'

function Progress({ value, label }) {
  const determinate = typeof value === 'number'

  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label={label}
      aria-valuemin={determinate ? 0 : undefined}
      aria-valuemax={determinate ? 100 : undefined}
      aria-valuenow={determinate ? Math.round(value) : undefined}
    >
      <div
        className={`${styles.bar}${determinate ? '' : ` ${styles.indeterminate}`}`}
        style={determinate ? { width: `${Math.min(100, Math.max(0, value))}%` } : undefined}
      />
    </div>
  )
}

export default Progress
