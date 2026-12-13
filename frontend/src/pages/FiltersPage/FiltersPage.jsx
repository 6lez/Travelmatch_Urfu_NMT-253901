import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TRANSFER_TYPE } from '../../data/dictionaries.js'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import ApiErrorNotice from '../../components/common/ApiErrorNotice/ApiErrorNotice.jsx'
import Button from '../../components/common/Button/Button.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import { formatMoney, formatRequestId, formatVariantId, plural } from '../../utils/format.js'

const COMFORT = [
  { value: 'all', label: 'Любой комфорт' },
  { value: 'optimal', label: 'Оптимальный' },
  { value: 'increased', label: 'Повышенный' },
]

const DEFAULT_FILTERS = {
  maxPrice: '',
  comfort: 'all',
  onlyInBudget: false,
  transfers: [],
}

function FiltersPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { requests, loading, errorInfo, getVariants } = useTrip()

  const requestsWithVariants = requests.filter((request) => getVariants(request.id).length > 0)
  const [requestId, setRequestId] = useState(null)
  const activeRequest =
    requestsWithVariants.find((request) => request.id === Number(requestId)) ??
    requestsWithVariants[0] ??
    null

  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [saved, setSaved] = useState([])

  const variants = activeRequest ? getVariants(activeRequest.id) : []

  const matching = variants.filter((variant) => {
    const price = variant.cost?.perPerson ?? 0
    if (filters.maxPrice && price > Number(filters.maxPrice)) return false
    if (filters.onlyInBudget && variant.isOverBudget) return false
    if (filters.comfort === 'optimal' && variant.isOverBudget) return false
    if (filters.comfort === 'increased' && !variant.isOverBudget) return false
    if (filters.transfers.length && !filters.transfers.includes(variant.transfer?.type))
      return false
    return true
  })

  if (loading && !requests.length) {
    return <PageLoading title="Загружаем фильтры" description="Получаем варианты заявок." />
  }

  const toggleTransfer = (type) => {
    setFilters((prev) => ({
      ...prev,
      transfers: prev.transfers.includes(type)
        ? prev.transfers.filter((item) => item !== type)
        : [...prev.transfers, type],
    }))
  }

  const saveCurrent = () => {
    if (!activeRequest) return
    const name = `Набор ${saved.length + 1}`
    setSaved((prev) => [
      ...prev,
      {
        name,
        requestId: activeRequest.id,
        filter: { ...filters, transfers: [...filters.transfers] },
        count: matching.length,
      },
    ])
    toast(`Набор фильтров сохранён`, 'success')
  }

  const applySaved = (item) => {
    setRequestId(item.requestId)
    setFilters(item.filter)
    toast(`Набор «${item.name}» применён`, 'success')
  }

  const hiddenCount = variants.length - matching.length
  const hiddenSample = variants.find((v) => !matching.includes(v))

  return (
    <section>
      <PageHeader
        breadcrumbs={[
          { label: 'Заявки', to: '/requests' },
          ...(activeRequest
            ? [
                { label: formatRequestId(activeRequest.id), to: `/requests/${activeRequest.id}` },
                { label: 'Варианты', to: `/requests/${activeRequest.id}/variants` },
              ]
            : []),
          { label: 'Фильтры' },
        ]}
        title="Фильтры подбора"
        subtitle="Отбор вариантов по стоимости и составу. Фильтры применяются к текущей заявке и не меняют сохранённые подборки."
        actions={
          <>
            <Button variant="secondary" icon="close" onClick={() => navigate(activeRequest ? `/requests/${activeRequest.id}/variants` : '/requests')}>
              Закрыть
            </Button>
            <Button
              icon="check"
              disabled={!activeRequest}
              onClick={() => toast(`Показано ${matching.length} из ${variants.length} вариантов`, 'success')}
            >
              Показать {matching.length} {plural(matching.length, ['вариант', 'варианта', 'вариантов'])}
            </Button>
          </>
        }
      />

      <ApiErrorNotice title="Не удалось загрузить фильтры" />

      {requestsWithVariants.length === 0 ? (
        !errorInfo && (
          <div className="card card--pad">
            <EmptyState
              icon="sliders"
              title="Нет вариантов для фильтрации"
              description="Сначала сформируйте варианты по заявке — после этого фильтры станут доступны."
              actions={<Button onClick={() => navigate('/requests')}>К заявкам</Button>}
            />
          </div>
        )
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '320px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 12 }}>Параметры отбора</h2>

            <div className="field__label">Заявка</div>
            <select
              className="input"
              value={activeRequest.id}
              onChange={(event) => setRequestId(Number(event.target.value))}
              style={{ marginBottom: 14 }}
            >
              {requestsWithVariants.map((request) => (
                <option key={request.id} value={request.id}>
                  {formatRequestId(request.id)} · {request.destinationCityName}
                </option>
              ))}
            </select>

            <div className="field__label">Цена за человека, ₽</div>
            <div className="row" style={{ gap: 8, marginBottom: 4 }}>
              <input
                className="input"
                type="number"
                min="0"
                placeholder="от"
                value={filters.maxPrice ? '' : ''}
                readOnly
                style={{ display: 'none' }}
              />
              <input
                className="input"
                type="number"
                min="0"
                step="500"
                placeholder={`до ${formatMoney(activeRequest.budgetPerPerson)}`}
                value={filters.maxPrice}
                onChange={(event) => setFilters((prev) => ({ ...prev, maxPrice: event.target.value }))}
              />
            </div>
            <div className="field__hint" style={{ marginBottom: 14 }}>
              Бюджет заявки — {formatMoney(activeRequest.budgetPerPerson)} ₽ / чел.
            </div>

            <div className="field__label">Трансфер</div>
            <div className="chips" style={{ marginBottom: 14 }}>
              {Object.entries(TRANSFER_TYPE).map(([value, label]) => {
                const on = filters.transfers.includes(value)
                return (
                  <button
                    key={value}
                    type="button"
                    className={`chip ${on ? 'chip--on' : ''}`}
                    onClick={() => toggleTransfer(value)}
                  >
                    {on ? <Icon name="check" size="sm" /> : null}
                    {label}
                  </button>
                )
              })}
            </div>

            <div className="field__label">Комфорт</div>
            <div className="chips" style={{ marginBottom: 14 }}>
              {COMFORT.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`chip ${filters.comfort === item.value ? 'chip--on' : ''}`}
                  onClick={() => setFilters((prev) => ({ ...prev, comfort: item.value }))}
                >
                  {filters.comfort === item.value ? <Icon name="check" size="sm" /> : null}
                  {item.label}
                </button>
              ))}
            </div>

            <label className="checkline" style={{ marginBottom: 16 }}>
              <input
                type="checkbox"
                checked={filters.onlyInBudget}
                onChange={(event) => setFilters((prev) => ({ ...prev, onlyInBudget: event.target.checked }))}
              />
              <span>Только варианты в бюджете</span>
            </label>

            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={() => setFilters(DEFAULT_FILTERS)}>
                Сбросить
              </button>
              <button
                type="button"
                className="btn btn--primary"
                style={{ flex: 1 }}
                onClick={() => toast(`Показано ${matching.length} из ${variants.length} вариантов`, 'success')}
              >
                Показать {matching.length}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card card--pad">
              <div className="row--between" style={{ marginBottom: 10 }}>
                <h2 className="h2">Сохранённые наборы</h2>
                <button type="button" className="btn btn--sm btn--ghost" onClick={saveCurrent}>
                  <Icon name="bookmark" size="sm" /> Сохранить текущий
                </button>
              </div>
              {saved.length === 0 ? (
                <p className="muted">Настройте фильтры и нажмите «Сохранить текущий», чтобы вернуться к набору позже.</p>
              ) : (
                saved.map((item) => (
                  <div className="vrow" key={item.name}>
                    <div className="vrow__main">
                      <div className="vrow__nm">{item.name}</div>
                      <div className="vrow__meta">
                        {formatRequestId(item.requestId)} · {item.count} {plural(item.count, ['вариант подходит', 'варианта подходят', 'вариантов подходят'])}
                      </div>
                    </div>
                    <div className="vrow__acts">
                      <button type="button" className="btn btn--sm" onClick={() => applySaved(item)}>Применить</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="card card--pad">
              <div className="row--between" style={{ marginBottom: 10 }}>
                <h2 className="h2">Подходят под фильтры</h2>
                <span className="badge badge--ok">{matching.length} из {variants.length}</span>
              </div>
              {matching.length === 0 ? (
                <EmptyState
                  icon="sliders"
                  title="Ничего не подошло"
                  description="Ослабьте ограничения: увеличьте цену или снимите фильтр по транспорту."
                  actions={<Button variant="secondary" onClick={() => setFilters(DEFAULT_FILTERS)}>Сбросить фильтры</Button>}
                />
              ) : (
                matching.map((variant) => (
                  <div className="vrow" key={variant.id}>
                    <div className="vrow__thumb" />
                    <div className="vrow__main">
                      <div className="vrow__nm">{formatVariantId(variant.id)} · {variant.title}</div>
                      <div className="vrow__meta">
                        {TRANSFER_TYPE[variant.transfer?.type] ?? 'Транспорт'} · {variant.accommodation?.title ?? '—'} · {variant.duration ?? '—'}
                      </div>
                    </div>
                    <div className="tar">
                      <div className="vrow__price">{formatMoney(variant.cost?.perPerson)} ₽</div>
                      <div className="muted">{formatMoney(variant.cost?.group)} на группу</div>
                    </div>
                    <div className="vrow__acts">
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={() => navigate(`/requests/${activeRequest.id}/variants/${variant.id}`)}
                      >
                        Карточка
                      </button>
                    </div>
                  </div>
                ))
              )}
              {hiddenCount > 0 && hiddenSample && (
                <div className="alert alert--warn" style={{ marginTop: 12, fontSize: 12 }}>
                  <Icon name="alert" size="sm" />
                  <div>
                    Скрыт {hiddenCount} {plural(hiddenCount, ['вариант', 'варианта', 'вариантов'])}: <b>{formatVariantId(hiddenSample.id)} «{hiddenSample.title}»</b> не подходит под текущие фильтры.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default FiltersPage
