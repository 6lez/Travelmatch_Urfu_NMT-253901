import styles from './DescriptionList.module.css'

function DescriptionList({ items = [], rows = false, className = '' }) {
  const classes = [styles.list, rows ? styles.rows : '', className].filter(Boolean).join(' ')

  return (
    <dl className={classes}>
      {items.map((item) => (
        <div key={item.term} className={styles.row}>
          <dt className={styles.term}>{item.term}</dt>
          <dd className={styles.value}>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export default DescriptionList
