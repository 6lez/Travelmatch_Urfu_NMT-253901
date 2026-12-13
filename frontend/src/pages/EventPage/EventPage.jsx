import { useNavigate, useParams } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import Button from '../../components/common/Button/Button.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { formatDateRangeShort, formatRequestId } from '../../utils/format.js'

const ACTION_LABEL = {
  created: 'Создание',
  updated: 'Изменение',
  deleted: 'Удаление',
  options_generated: 'Формирование вариантов',
  status_changed: 'Изменение статуса',
}

function EventPage() {
  const { id, eventId } = useParams()
  const navigate = useNavigate()
  const { getRequest, getHistory, loading, errorInfo, refresh } = useTrip()

  const request = getRequest(id)

  if (loading && !request) {
    return <PageLoading title="Загружаем событие" description="Получаем запись журнала." />
  }

  if (!request) {
    if (errorInfo) {
      return <ErrorState error={errorInfo} onRetry={refresh} retrying={loading} />
    }
    return (
      <EmptyState
        title="Заявка не найдена"
        description="Возможно, заявка была удалена или ссылка неверна."
        actions={<Button onClick={() => navigate('/requests')}>К заявкам</Button>}
      />
    )
  }

  const events = getHistory(request.id)
  const event = events.find((item) => String(item.id) === String(eventId))

  if (!event) {
    return (
      <EmptyState
        icon="event"
        title="Событие не найдено"
        description="Запись могла быть удалена или ссылка неверна."
        actions={
          <Button onClick={() => navigate(`/requests/${request.id}/history`)}>
            К истории заявки
          </Button>
        }
      />
    )
  }

  const index = events.findIndex((item) => String(item.id) === String(eventId))
  const prev = index > 0 ? events[index - 1] : null
  const next = index < events.length - 1 ? events[index + 1] : null
  const neighbors = [prev, next].filter(Boolean)

  return (
    <section>
      <PageHeader
        breadcrumbs={[
          { label: 'Заявки', to: '/requests' },
          { label: formatRequestId(request.id), to: `/requests/${request.id}` },
          { label: 'История', to: `/requests/${request.id}/history` },
          { label: 'Событие' },
        ]}
        title={event.title || 'Событие журнала'}
        subtitle={`${event.time ?? '—'} · ${event.actor ?? 'Система'} · тип события: ${ACTION_LABEL[event.type] ?? event.type}`}
        actions={
          <>
            <Button variant="secondary" icon="arrow-left" onClick={() => navigate(`/requests/${request.id}/history`)}>
              К истории
            </Button>
            <Button variant="secondary" icon="folder" onClick={() => navigate(`/collections/${request.id}`)}>
              К подборке
            </Button>
          </>
        }
      />

      <div className="cols cols--2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 10 }}>Что изменилось</h2>
            <table className="tbl tbl--sticky">
              <thead>
                <tr>
                  <th></th>
                  <th>Значение</th>
                  <th>Детали</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="muted">Событие</td>
                  <td><b>{event.title}</b></td>
                  <td>{ACTION_LABEL[event.type] ?? event.type}</td>
                </tr>
                <tr>
                  <td className="muted">Автор</td>
                  <td>{event.actor ?? 'Система'}</td>
                  <td className="muted">{event.time ?? '—'}</td>
                </tr>
                <tr>
                  <td className="muted">Заявка</td>
                  <td>{formatRequestId(request.id)}</td>
                  <td>{request.destinationCityName} · {formatDateRangeShort(request.departureDate, request.returnDate)}</td>
                </tr>
              </tbody>
            </table>
            <div className="alert alert--info" style={{ marginTop: 12 }}>
              <Icon name="info" size="sm" />
              <div>Событие сформировано автоматически и хранится в журнале заявки.</div>
            </div>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 8 }}>Основание</h2>
            <p className="muted" style={{ margin: 0 }}>
              Действие зафиксировано в журнале заявки {formatRequestId(request.id)}. Изменение сразу попало в журнал; отменить его нельзя — новое действие будет отдельным событием.
            </p>
          </div>

          <div className="card card--pad">
            <div className="row--between" style={{ marginBottom: 8 }}>
              <h2 className="h2">Соседние события</h2>
              <span className="muted">{Math.min(index + 1, events.length)} из {events.length}</span>
            </div>
            {neighbors.length ? (
              <div className="tl">
                {neighbors.map((item) => (
                  <div className="tl__i" key={item.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/requests/${request.id}/history/${item.id}`)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/requests/${request.id}/history/${item.id}`) }}>
                    <div className="tl__t">{item.title}</div>
                    <div className="tl__m">{ACTION_LABEL[item.type] ?? item.type}</div>
                    <div className="tl__m">{item.actor ?? 'Система'} · {item.time ?? '—'}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Соседних событий нет.</p>
            )}
            <button type="button" className="btn btn--sm btn--ghost mt8" onClick={() => navigate(`/requests/${request.id}/history`)}>
              Вся история заявки
            </button>
          </div>
        </div>

        <div className="sticky-col" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 10 }}>Связанные объекты</h2>
            <div className="pitem" style={{ paddingLeft: 0, paddingRight: 0, cursor: 'pointer' }} onClick={() => navigate(`/requests/${request.id}`)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/requests/${request.id}`) }}>
              <Icon name="arrow-right" className="pitem__ic" />
              <span className="pitem__t"><span className="muted" style={{ display: 'block', fontSize: 11 }}>Заявка</span>{formatRequestId(request.id)} · {request.destinationCityName}</span>
            </div>
            <div className="pitem" style={{ paddingLeft: 0, paddingRight: 0, cursor: 'pointer' }} onClick={() => navigate(`/collections/${request.id}`)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/collections/${request.id}`) }}>
              <Icon name="arrow-right" className="pitem__ic" />
              <span className="pitem__t"><span className="muted" style={{ display: 'block', fontSize: 11 }}>Подборка</span>Подборка {formatRequestId(request.id)}</span>
            </div>
            <div className="pitem" style={{ paddingLeft: 0, paddingRight: 0, cursor: 'pointer' }} onClick={() => navigate(`/requests/${request.id}/history`)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/requests/${request.id}/history`) }}>
              <Icon name="arrow-right" className="pitem__ic" />
              <span className="pitem__t"><span className="muted" style={{ display: 'block', fontSize: 11 }}>История</span>Журнал заявки</span>
            </div>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 8 }}>Правило журнала</h2>
            <p className="muted" style={{ margin: 0 }}>
              Журнал неизменяем: события не редактируются и не удаляются. Каждая запись хранит автора, время и объект изменения — по ним восстанавливается история заявки.
            </p>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 8 }}>Вернуться к работе</h2>
            <button type="button" className="btn btn--primary" style={{ width: '100%', marginBottom: 8 }} onClick={() => navigate(`/collections/${request.id}`)}>
              <Icon name="folder" size="sm" /> Открыть подборку
            </button>
            <button type="button" className="btn" style={{ width: '100%' }} onClick={() => navigate('/requests')}>
              К реестру заявок
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default EventPage
