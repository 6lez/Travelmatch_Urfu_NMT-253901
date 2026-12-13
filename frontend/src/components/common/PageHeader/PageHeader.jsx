import Breadcrumbs from '../Breadcrumbs/Breadcrumbs.jsx'
import styles from './PageHeader.module.css'

function PageHeader({ breadcrumbs, title, subtitle, actions, meta, className = '' }) {
  return (
    <header className={`${styles.pagehead}${className ? ` ${className}` : ''}`}>
      <div className={styles.main}>
        {breadcrumbs?.length ? <Breadcrumbs items={breadcrumbs} /> : null}
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {meta && <div className={styles.meta}>{meta}</div>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}

export default PageHeader
