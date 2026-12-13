import Button from '../Button/Button.jsx'
import EmptyState from '../EmptyState/EmptyState.jsx'
import { formatApiError, normalizeApiError } from '../../../utils/apiErrors.js'
import styles from './ErrorState.module.css'

function ErrorState({
  error,
  onRetry,
  retrying = false,
  retryLabel = 'Повторить',
  onBack,
  backLabel = 'Назад',
  title,
  description,
  hint,
}) {
  const info = normalizeApiError(error)
  const notFound = info.kind === 'not-found'
  const actions = (
    <>
      {onRetry && (
        <Button icon="refresh" loading={retrying} onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
      {onBack && (
        <Button variant="secondary" onClick={onBack}>
          {backLabel}
        </Button>
      )}
    </>
  )

  return (
    <div className={styles.wrap}>
      <EmptyState
        tone={notFound ? 'neutral' : 'danger'}
        icon={notFound ? 'search' : 'alert-circle'}
        title={title ?? info.title}
        description={description ?? formatApiError(error)}
        actions={onRetry || onBack ? actions : undefined}
        hint={
          hint ??
          (info.retryable
            ? 'Введённые данные и текущий экран сохранены — повторите действие, не перезапуская приложение.'
            : undefined)
        }
      />
      {info.details.length > 0 && (
        <details className={styles.details}>
          <summary>Подробности ошибки</summary>
          <ul>
            {info.details.map((detail, index) => (
              <li key={`${detail}-${index}`}>{detail}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}

export default ErrorState
