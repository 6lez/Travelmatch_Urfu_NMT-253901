import Icon from '../Icon/Icon.jsx'
import styles from './Button.module.css'

const VARIANTS = ['primary', 'secondary', 'ghost', 'danger', 'link']

function Button({
  children,
  variant = 'primary',
  size = 'md',
  block = false,
  loading = false,
  icon,
  iconRight,
  type = 'button',
  disabled = false,
  className = '',
  ...rest
}) {
  const classes = [
    styles.button,
    styles[VARIANTS.includes(variant) ? variant : 'primary'],
    size === 'sm' ? styles.sm : '',
    block ? styles.block : '',
    loading ? styles.loading : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type={type} className={classes} disabled={disabled || loading} {...rest}>
      {loading && <span className={styles.spinner} aria-hidden="true" />}
      {!loading && icon && <Icon name={icon} size="sm" />}
      <span>{children}</span>
      {!loading && iconRight && <Icon name={iconRight} size="sm" />}
    </button>
  )
}

export default Button
