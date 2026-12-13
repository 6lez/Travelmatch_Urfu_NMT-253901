import { useNavigate, useParams } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import Button from '../../components/common/Button/Button.jsx'
import Card from '../../components/common/Card/Card.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import { formatDateRangeShort, formatMoney, formatRequestId, plural } from '../../utils/format.js'
import { downloadXlsxTable } from '../../utils/export.js'

function CollectionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const {
    getRequest,
    getVariants,
    getSavedIds,
    getChosenVariantId,
    getCollectionMeta,
    getSelectedIds,
    toggleCompare,
    loading,
    errorInfo,
    refresh,
  } = useTrip()

  const request = getRequest(id)

  if (loading && !request) {
    return <PageLoading title="Загружаем подборку" description="Получаем сохранённые варианты." />
  }

  if (!request || getCollectionMeta(request.id)?.deleted) {
    if (errorInfo) {
      return <ErrorState error={errorInfo} onRetry={refresh} retrying={loading} />
    }
    return (
      <EmptyState
        title="Подборка не найдена"
        description="Возможно, заявка была удалена или ссылка неверна."
        actions={<Button onClick={() => navigate('/collections')}>К подборкам</Button>}
      />
    )
  }

  const savedIds = getSavedIds(request.id)
  const variants = getVariants(request.id).filter((variant) => savedIds.includes(variant.id))
  const selectedIds = getSelectedIds(request.id)
  const chosen = getChosenVariantId(request.id)

  const total = variants.reduce((sum, variant) => sum + (variant.cost?.group ?? 0), 0)
  const perPerson = variants.length
    ? Math.round(
        variants.reduce((sum, variant) => sum + (variant.cost?.perPerson ?? 0), 0) /
          variants.length,
      )
    : 0
  const withinBudget = variants.filter((variant) => !variant.isOverBudget).length
  const displayName =
    getCollectionMeta(request.id)?.name || `Подборка ${formatRequestId(request.id)}`

  const openVariant = (variant) => navigate(`/requests/${request.id}/variants/${variant.id}`)

  const handleExport = () => {
    downloadXlsxTable(`travelmatch-collection-${request.id}`, displayName.slice(0, 31), [
      [
        'Вариант',
        'Название',
        'Цена за человека, ₽',
        'Цена на группу, ₽',
        'Размещение',
        'Питание',
        'Выбран',
        'В пределах бюджета',
      ],
      ...variants.map((variant) => [
        `V-${String(variant.id).padStart(3, '0')}`,
        variant.title,
        variant.cost?.perPerson ?? '',
        variant.cost?.group ?? '',
        variant.accommodation?.title ?? '',
        variant.meal?.title ?? '',
        variant.id === chosen ? 'Да' : 'Нет',
        variant.isOverBudget ? 'Нет' : 'Да',
      ]),
    ])
    toast('Подборка выгружена в XLSX', 'success')
  }

  return (
    <section>
      <PageHeader
        breadcrumbs={[
          { label: 'Заявки', to: '/requests' },
          { label: 'Подборки', to: '/collections' },
          { label: displayName },
        ]}
        title={displayName}
        subtitle={`Заявка ${formatRequestId(request.id)} · ${request.destinationCityName} · ${formatDateRangeShort(request.departureDate, request.returnDate)} · ${request.peopleCount} человек · бюджет ${formatMoney(request.budgetPerPerson)} ₽ на человека`}
        actions={
          <>
            <Button variant="secondary" icon="download" onClick={handleExport}>
              XLSX
            </Button>
            <Button variant="secondary" icon="columns" onClick={() => navigate(`/requests/${request.id}/compare`)}>
              Сравнить выбранные
            </Button>
            <Button icon="check" onClick={() => navigate(`/requests/${request.id}/program`)}>
              Сформировать заявку
            </Button>
          </>
        }
      />

      <div className="cols cols--2">
        <Card
          title={`Сохранённые варианты · ${variants.length}`}
          subtitle="Отметьте варианты для сравнения или откройте карточку."
        >
          {variants.length === 0 ? (
            <EmptyState
              icon="bookmark"
              title="В подборке пусто"
              description="Сохраните варианты на экране подбора, чтобы добавить их в подборку."
              actions={
                <Button onClick={() => navigate(`/requests/${request.id}/variants`)}>
                  К вариантам
                </Button>
              }
            />
          ) : (
            <div>
              {variants.map((variant) => {
                const inCompare = selectedIds.includes(variant.id)
                return (
                  <div className="vrow" key={variant.id}>
                    <input
                      className="vrow__chk"
                      type="checkbox"
                      checked={inCompare}
                      onChange={() => toggleCompare(request.id, variant.id)}
                      aria-label={`Добавить вариант ${variant.id} в сравнение`}
                    />
                    <div className="vrow__thumb" />
                    <div className="vrow__main">
                      <div className="vrow__nm">{variant.title}</div>
                      <div className="vrow__meta">
                        {variant.accommodation?.title} · {variant.meal?.title}
                        {variant.id === chosen ? ' · выбран' : ''}
                      </div>
                    </div>
                    <div className="tar">
                      <div className="vrow__price">{formatMoney(variant.cost.perPerson)} ₽</div>
                      <div className="muted">за человека</div>
                    </div>
                    <div className="vrow__acts">
                      <Button size="sm" variant="secondary" onClick={() => openVariant(variant)}>
                        Открыть
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card title="Итоги подборки">
            <div className="cost">
              <span className="muted">Вариантов сохранено</span>
              <b>{variants.length}</b>
            </div>
            <div className="cost">
              <span className="muted">Средняя цена на человека</span>
              <b>{perPerson ? `${formatMoney(perPerson)} ₽` : '—'}</b>
            </div>
            <div className="cost">
              <span className="muted">Суммарно на группу</span>
              <b>{total ? `${formatMoney(total)} ₽` : '—'}</b>
            </div>
            <div className="cost">
              <span className="muted">В пределах бюджета</span>
              <b>
                {withinBudget} из {variants.length}
              </b>
            </div>
            <div className="cost cost--total">
              <span>Бюджет на человека</span>
              <span>{formatMoney(request.budgetPerPerson)} ₽</span>
            </div>
          </Card>

          <Card title="Действия">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <Button
                block
                icon="columns"
                onClick={() => {
                  if (selectedIds.length < 2) {
                    toast('Для сравнения выберите минимум 2 варианта', 'error')
                    return
                  }
                  navigate(`/requests/${request.id}/compare`)
                }}
              >
                Сравнить выбранные
              </Button>
              <Button
                block
                variant="secondary"
                icon="doc"
                onClick={() => navigate(`/requests/${request.id}`)}
              >
                К заявке
              </Button>
              <Button
                block
                variant="secondary"
                icon="clock"
                onClick={() => navigate(`/requests/${request.id}/history`)}
              >
                История изменений
              </Button>
            </div>
            <p className="muted mt12" style={{ display: 'flex', gap: 6 }}>
              <Icon name="info" size="sm" />В сравнении может быть от 2 до 3 вариантов.{' '}
              {plural(selectedIds.length, ['Выбран', 'Выбрано', 'Выбрано'])} {selectedIds.length}.
            </p>
          </Card>
        </div>
      </div>
    </section>
  )
}

export default CollectionPage
