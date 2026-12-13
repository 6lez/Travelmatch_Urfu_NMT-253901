import { Link } from 'react-router-dom'
import styles from './Breadcrumbs.module.css'

function Breadcrumbs({ items = [] }) {
  return (
    <nav className={styles.crumbs} aria-label="Хлебные крошки">
      {items.map((item, index) => {
        const isLast = index === items.length - 1

        return (
          <span key={`${item.label}-${index}`} className={styles.item}>
            {index > 0 && (
              <span className={styles.separator} aria-hidden="true">
                /
              </span>
            )}
            {item.to && !isLast ? (
              <Link to={item.to} className={styles.link}>
                {item.label}
              </Link>
            ) : item.onClick && !isLast ? (
              <button type="button" className={styles.link} onClick={item.onClick}>
                {item.label}
              </button>
            ) : (
              <span className={styles.current}>{item.label}</span>
            )}
          </span>
        )
      })}
    </nav>
  )
}

export default Breadcrumbs
