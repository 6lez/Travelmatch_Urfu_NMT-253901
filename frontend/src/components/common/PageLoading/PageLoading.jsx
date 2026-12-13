import Card from '../Card/Card.jsx'
import Progress from '../Progress/Progress.jsx'
import Skeleton from '../Skeleton/Skeleton.jsx'
import styles from './PageLoading.module.css'

function PageLoading({
  title = 'Загружаем данные',
  description = 'Получаем актуальные данные из FastAPI.',
}) {
  return (
    <section>
      <Card>
        <div className={styles.state} role="status" aria-live="polite">
          <span className={styles.spinner} aria-hidden="true" />
          <h3>{title}</h3>
          <p className="muted">{description}</p>
          <Progress label={title} />
          <div className={styles.lines} aria-hidden="true">
            <Skeleton variant="lineLg" width="58%" />
            <Skeleton variant="line" width="82%" />
            <Skeleton variant="line" width="68%" />
          </div>
        </div>
      </Card>
    </section>
  )
}

export default PageLoading
