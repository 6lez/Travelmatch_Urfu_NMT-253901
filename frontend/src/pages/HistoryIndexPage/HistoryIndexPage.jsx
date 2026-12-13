import { useNavigate } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import ApiErrorNotice from '../../components/common/ApiErrorNotice/ApiErrorNotice.jsx'
import Button from '../../components/common/Button/Button.jsx'
import Card from '../../components/common/Card/Card.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { formatDateRangeShort, formatRequestId, plural } from '../../utils/format.js'

function HistoryIndexPage() {
  const navigate = useNavigate()
  const { requests, loading, errorInfo, getHistory } = useTrip()

  if (loading && !requests.length) {
    return <PageLoading title="Загружаем историю" description="Собираем журнал по заявкам." />
  }

  const totalEvents = requests.reduce((sum, request) => sum + getHistory(request.id).length, 0)

  return (
    <section>
      <PageHeader
        breadcrumbs={[{ label: 'Работа', to: '/requests' }, { label: 'История изменений' }]}
        title="История изменений"
        subtitle="Журнал событий по всем заявкам: создание, формирование вариантов, подтверждение и отмена."
        actions={
          <Button variant="secondary" icon="grid" onClick={() => navigate('/requests')}>
            К заявкам
          </Button>
        }
      />

      <ApiErrorNotice title="Не удалось загрузить историю" />

      <div className="kpi">
        <div className="kpi__c">
          <div className="kpi__l">Заявок в журнале</div>
          <div className="kpi__v">{requests.length}</div>
          <div className="muted">всего заявок</div>
        </div>
        <div className="kpi__c">
          <div className="kpi__l">Событий</div>
          <div className="kpi__v">{totalEvents}</div>
          <div className="muted">записей истории</div>
        </div>
        <div className="kpi__c">
          <div className="kpi__l">С вариантами</div>
          <div className="kpi__v">
            {requests.filter((request) => getHistory(request.id).length > 0).length}
          </div>
          <div className="muted">есть события</div>
        </div>
        <div className="kpi__c">
          <div className="kpi__l">Среднее на заявку</div>
          <div className="kpi__v">
            {requests.length ? Math.round(totalEvents / requests.length) : 0}
          </div>
          <div className="muted">событий</div>
        </div>
      </div>

      {requests.length === 0 ? (
        !errorInfo && (
          <div className="card card--pad">
            <EmptyState
              icon="clock"
              title="Журнал пуст"
              description="Создайте первую заявку — события начнут появляться автоматически."
              actions={<Button onClick={() => navigate('/requests/new')}>Создать заявку</Button>}
            />
          </div>
        )
      ) : (
        <Card flush title="Заявки" subtitle="Откройте заявку, чтобы увидеть полный журнал событий.">
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Заявка</th>
                  <th>Направление</th>
                  <th>Даты</th>
                  <th className="tar">Событий</th>
                  <th aria-label="Действие" />
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const events = getHistory(request.id)
                  return (
                    <tr key={request.id}>
                      <td style={{ fontWeight: 600 }}>{formatRequestId(request.id)}</td>
                      <td>{request.destinationCityName}</td>
                      <td className="nowrap">
                        {formatDateRangeShort(request.departureDate, request.returnDate)}
                      </td>
                      <td className="tar">
                        {events.length}{' '}
                        <span className="muted">
                          {plural(events.length, ['запись', 'записи', 'записей'])}
                        </span>
                      </td>
                      <td className="tar">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => navigate(`/requests/${request.id}/history`)}
                        >
                          Открыть
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </section>
  )
}

export default HistoryIndexPage
