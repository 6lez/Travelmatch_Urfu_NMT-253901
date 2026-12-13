import Icon from '../Icon/Icon.jsx'
import styles from './Field.module.css'

function Field({ id, label, required = false, hint, error, className = '', children }) {
  const classes = [styles.field, error ? styles.invalid : '', className].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      {label && (
        <label className={styles.label} htmlFor={id}>
          {label}
          {required && <span className={styles.required}> *</span>}
        </label>
      )}
      {children}
      {hint && !error && <span className={styles.hint}>{hint}</span>}
      {error && (
        <span className={styles.error} id={id ? `${id}-error` : undefined} role="alert">
          <Icon name="alert-circle" size="sm" />
          {error}
        </span>
      )}
    </div>
  )
}

export default Field
