import { useTrip } from '../../../context/useTrip.js'
import Card from '../Card/Card.jsx'
import ErrorState from '../ErrorState/ErrorState.jsx'

// Единое представление ошибки загрузки для экранов, которые строятся
// на данных TripProvider: сообщение + повтор без перезапуска приложения.
function ApiErrorNotice({ title = 'Не удалось загрузить данные' }) {
  const { errorInfo, loading, refresh } = useTrip()

  if (!errorInfo) return null

  return (
    <Card style={{ marginBottom: 16 }}>
      <ErrorState error={errorInfo} title={title} onRetry={refresh} retrying={loading} />
    </Card>
  )
}

export default ApiErrorNotice
