import { useNavigate, useParams } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import Alert from '../../components/common/Alert/Alert.jsx'
import Button from '../../components/common/Button/Button.jsx'
import Card from '../../components/common/Card/Card.jsx'
import DescriptionList from '../../components/common/DescriptionList/DescriptionList.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import HistoryTimeline from '../../components/domain/HistoryTimeline/HistoryTimeline.jsx'
import { downloadCsv } from '../../utils/export.js'
import { formatRequestId, formatVariantId, plural } from '../../utils/format.js'

function HistoryPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { getRequest, getHistory, getSavedIds, getChosenVariantId, loading, errorInfo, refresh } =
    useTrip()

  const request = getRequest(id)

  if (loading && !request) {
    return <PageLoading title="Загружаем историю" description="События получаем из FastAPI." />
  }

  if (!request) {
    if (errorInfo) {
      return <ErrorState error={errorInfo} onRetry={refresh} retrying={loading} />
    }

    return (
      <EmptyState
        title="Заявка не найдена"
        description="Возможно, заявка была удалена или ссылка неверна."
        actions={<Button onClick={() => navigate('/requests')}>К списку заявок</Button>}
      />
    )
  }

  const events = getHistory(request.id)

  const searchRuns = events.filter((event) => event.type === 'options_generated').length
  const selections = events.filter(
    (event) => event.type === 'status_changed' && /подтвержд/i.test(event.title),
  ).length
  const replacements = Math.max(0, selections - 1)
  const chosenVariantId = getChosenVariantId(request.id)

  const summary = [
    { term: 'Создана', value: request.createdAt },
    { term: 'Формирований вариантов', value: searchRuns },
    { term: 'Вариантов в черновике выбора', value: getSavedIds(request.id).length },
    { term: 'Подтверждений заявки', value: selections },
    { term: 'Замен выбора', value: replacements },
    {
      term: 'Текущий вариант',
      value: chosenVariantId ? formatVariantId(chosenVariantId) : 'не выбран',
    },
  ]

  const handleExport = () => {
    const rows = [
      ['Время', 'Событие', 'Автор'],
      ...events.map((event) => [event.time, event.title, event.actor ?? '']),
    ]

    downloadCsv(`history-${formatRequestId(request.id)}.csv`, rows)
    toast(`История заявки ${formatRequestId(request.id)} выгружена в CSV`, 'success')
  }

  return (
    <section>
      <PageHeader
        breadcrumbs={[
          { label: 'Заявки', to: '/requests' },
          { label: formatRequestId(request.id), to: `/requests/${request.id}` },
          { label: 'История' },
        ]}
        title="История изменений"
        subtitle="Журнал событий заявки: параметры, подбор, работа с подборкой и выбор итогового варианта."
        actions={
          <>
            <Button
              variant="secondary"
              icon="folder"
              onClick={() => navigate(`/collections/${request.id}`)}
            >
              К подборке
            </Button>
            <Button
              variant="secondary"
              icon="download"
              onClick={handleExport}
              disabled={!events.length}
            >
              Экспорт журнала
            </Button>
          </>
        }
      />

      <div className="cols cols--2">
        <Card
          title="События"
          subtitle={`${events.length} ${plural(events.length, ['запись', 'записи', 'записей'])} · новые сверху`}
        >
          <HistoryTimeline
            events={events}
            newestFirst={false}
            eventHref={(event) => `/requests/${request.id}/history/${event.id}`}
            emptyAction={
              <Button
                variant="secondary"
                onClick={() => navigate(`/requests/${request.id}/variants`)}
              >
                К вариантам
              </Button>
            }
          />
        </Card>

        <div className="sticky-col" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card title="Сводка по заявке">
            <DescriptionList rows items={summary} />
          </Card>

          <Alert tone="info" title="История не редактируется">
            Записи добавляются системой при каждом действии с заявкой.
          </Alert>
        </div>
      </div>
    </section>
  )
}

export default HistoryPage
