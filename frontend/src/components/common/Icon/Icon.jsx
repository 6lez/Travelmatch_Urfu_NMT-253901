import styles from './Icon.module.css'

const SIZES = {
  sm: 'sm',
  md: 'md',
  lg: 'lg',
}

function Icon({ name, size = 'md', title, className = '' }) {
  const classes = [styles.icon, styles[SIZES[size] ?? 'md'], className].filter(Boolean).join(' ')
  const labelled = Boolean(title)

  return (
    <svg
      className={classes}
      role={labelled ? 'img' : undefined}
      aria-hidden={labelled ? undefined : 'true'}
      focusable="false"
    >
      {labelled && <title>{title}</title>}
      <use href={`#ic-${name}`} />
    </svg>
  )
}

export default Icon
