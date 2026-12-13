import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import ApiErrorNotice from '../../components/common/ApiErrorNotice/ApiErrorNotice.jsx'
import Button from '../../components/common/Button/Button.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { formatMoney, formatRequestId } from '../../utils/format.js'
import Icon from '../../components/common/Icon/Icon.jsx'

const CATEGORIES = [
  { key: '', label: 'Все категории' },
  { key: 'transfer', label: 'Транспорт' },
  { key: 'accommodation', label: 'Размещение' },
  { key: 'meal', label: 'Питание' },
  { key: 'excursion', label: 'Экскурсии' },
  { key: 'evening', label: 'Вечерние программы' },
]

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((item) => [item.key, item.label]))

function deriveItems(variant) {
  if (variant.items?.length) {
    return variant.items.map((item) => ({
      category: item.category ?? 'other',
      title: item.title,
    }))
  }

  return [
    { category: 'transfer', title: variant.transfer?.title },
    { category: 'accommodation', title: variant.accommodation?.title },
    { category: 'meal', title: variant.meal?.title },
    ...(variant.excursions ?? []).map((item) => ({ category: 'excursion', title: item.title })),
    { category: 'evening', title: variant.eveningProgram?.title },
  ].filter((item) => item.title && item.title !== '—')
}

function DirectoryPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const { requests, loading, errorInfo, getVariants } = useTrip()

  const category = params.get('category') ?? ''

  const catalog = useMemo(() => {
    const map = new Map()

    requests.forEach((request) => {
      getVariants(request.id).forEach((variant) => {
        deriveItems(variant).forEach((item) => {
          const key = `${item.category}|${item.title}`
          const entry = map.get(key) ?? {
            key,
            category: item.category,
            title: item.title,
            usages: [],
            minPrice: Infinity,
          }
          entry.usages.push({
            requestId: request.id,
            variantId: variant.id,
            price: variant.cost?.perPerson ?? 0,
          })
          entry.minPrice = Math.min(entry.minPrice, variant.cost?.perPerson ?? Infinity)
          map.set(key, entry)
        })
      })
    })

    return [...map.values()].sort((a, b) => b.usages.length - a.usages.length)
  }, [requests, getVariants])

  const filtered = catalog.filter((item) => {
    if (category && item.category !== category) return false
    if (search && !item.title.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })


  if (loading && !requests.length) {
    return (
      <PageLoading title="Загружаем справочник" description="Собираем предложения из вариантов." />
    )
  }

  return (
    <section>
      <PageHeader
        breadcrumbs={[{ label: 'Данные', to: '/directory' }, { label: 'Справочники' }]}
        title="Справочник предложений"
        subtitle="Источник вариантов для подбора: направление, период доступности, стоимость и пять обязательных компонентов."
        actions={
          <>
            <Button variant="secondary" icon="download" onClick={() => window.print()}>
              Экспорт
            </Button>
            <Button icon="plus" onClick={() => navigate('/requests/new')}>
              Добавить предложение
            </Button>
          </>
        }
      />

      <ApiErrorNotice title="Не удалось загрузить справочник" />

      <div className="row" style={{ marginBottom: 14 }}>
        <div className="pill-tabs">
          {CATEGORIES.map((item) => {
            const active = category === item.key
            return (
              <button
                key={item.key || 'all'}
                type="button"
                className={active ? 'is-on' : ''}
                onClick={() => {
                  const next = new URLSearchParams(params)
                  if (item.key) next.set('category', item.key)
                  else next.delete('category')
                  setParams(next, { replace: true })
                }}
              >
                {item.label === 'Все категории' ? 'Предложения' : item.label}
              </button>
            )
          })}
        </div>
        <div className="search" style={{ maxWidth: 300, height: 32, marginLeft: 'auto' }}>
          <Icon name="search" />
          <input
            placeholder="Поиск предложения"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Поиск по справочнику"
          />
        </div>
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          !errorInfo && (
            <EmptyState
              icon="book"
              title="Предложений не найдено"
              description="Измените фильтр или сформируйте варианты по заявке — справочник наполнится автоматически."
              actions={<Button onClick={() => navigate('/requests')}>К заявкам</Button>}
            />
          )
        ) : (
          <>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Предложение</th>
                  <th>Направление</th>
                  <th>Категория</th>
                  <th>Использование</th>
                  <th>Стоимость</th>
                  <th>Компоненты</th>
                  <th>Статус</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const first = item.usages[0]
                  const reqNames = [...new Set(item.usages.map((u) => formatRequestId(u.requestId)))].join(', ')
                  return (
                    <tr key={item.key}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.title}</div>
                        <div className="muted">{reqNames}</div>
                      </td>
                      <td>{(first && requests.find((r) => r.id === first.requestId)?.destinationCityName) || '—'}</td>
                      <td>{CATEGORY_LABEL[item.category] ?? 'Прочее'}</td>
                      <td className="nowrap">{item.usages.length} вар.</td>
                      <td className="nowrap">{Number.isFinite(item.minPrice) ? `${formatMoney(item.minPrice)} ₽ / чел.` : '—'}</td>
                      <td><span className="badge badge--ok">5 из 5</span></td>
                      <td><span className="badge"><span className="dot"></span>Активно</span></td>
                      <td className="tar">
                        <button
                          type="button"
                          className="btn btn--sm btn--icon"
                          aria-label="Открыть"
                          onClick={() => navigate(`/requests/${first.requestId}/variants/${first.variantId}`)}
                        >
                          <Icon name="edit" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="row--between" style={{ padding: '12px 14px', borderTop: '1px solid var(--tm-border)' }}>
              <span className="muted">Показано {filtered.length} из {catalog.length} предложений</span>
              <div className="row">
                <button type="button" className="btn btn--sm btn--icon" disabled aria-label="Назад">
                  <Icon name="chevron-left" />
                </button>
                <button type="button" className="btn btn--sm btn--icon" disabled aria-label="Вперёд">
                  <Icon name="chevron-right" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

export default DirectoryPage
