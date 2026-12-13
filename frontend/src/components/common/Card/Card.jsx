import styles from './Card.module.css'

function Card({
  title,
  subtitle,
  actions,
  footer,
  children,
  flush = false,
  tight = false,
  className = '',
}) {
  const hasHeader = Boolean(title || subtitle || actions)
  const classes = [styles.card, flush ? styles.flush : '', className].filter(Boolean).join(' ')

  return (
    <section className={classes}>
      {hasHeader && (
        <header className={styles.head}>
          <div className={styles.heading}>
            {title && <h2 className={styles.title}>{title}</h2>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      <div className={`${styles.body}${tight ? ` ${styles.tight}` : ''}`}>{children}</div>
      {footer && <footer className={styles.foot}>{footer}</footer>}
    </section>
  )
}

export default Card
