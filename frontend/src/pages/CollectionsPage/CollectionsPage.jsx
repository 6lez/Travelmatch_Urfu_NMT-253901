import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import Alert from '../../components/common/Alert/Alert.jsx'
import ApiErrorNotice from '../../components/common/ApiErrorNotice/ApiErrorNotice.jsx'
import Button from '../../components/common/Button/Button.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import Modal from '../../components/common/Modal/Modal.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { downloadXlsxTable } from '../../utils/export.js'
import { formatDateRangeShort, formatMoney, formatRequestId } from '../../utils/format.js'

const TABS = [
  { id: 'all', label: 'Все' },
  { id: 'chosen', label: 'С выбранным' },
  { id: 'empty', label: 'Пустые' },
]

function CollectionsPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const {
    requests,
    loading,
    errorInfo,
    getSavedIds,
    getVariants,
    getChosenVariantId,
    getCollectionMeta,
    listManualCollections,
    renameCollection,
    deleteCollection,
    createManualCollection,
  } = useTrip()

  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [renameTarget, setRenameTarget] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({ name: '', note: '' })
  const [createError, setCreateError] = useState('')

  const items = useMemo(() => {
    const fromRequests = requests
      .filter((request) => {
        const meta = getCollectionMeta(request.id)
        if (meta?.deleted) return false
        return getSavedIds(request.id).length > 0 || Boolean(meta)
      })
      .map((request) => {
        const ids = getSavedIds(request.id)
        const variants = getVariants(request.id).filter((variant) => ids.includes(variant.id))
        const meta = getCollectionMeta(request.id)
        return {
          key: String(request.id),
          request,
          variants,
          chosen: getChosenVariantId(request.id),
          name: meta?.name || `Подборка ${formatRequestId(request.id)}`,
          note: '',
          manual: false,
        }
      })

    const manual = listManualCollections().map((entry) => ({
      key: entry.id,
      request: null,
      variants: [],
      chosen: null,
      name: entry.name || 'Подборка без названия',
      note: entry.note || '',
      manual: true,
    }))

    return [...fromRequests, ...manual]
  }, [
    requests,
    getCollectionMeta,
    getSavedIds,
    getVariants,
    getChosenVariantId,
    listManualCollections,
  ])

  const counts = useMemo(
    () => ({
      all: items.length,
      chosen: items.filter((item) => item.chosen).length,
      empty: items.filter((item) => item.variants.length === 0).length,
    }),
    [items],
  )

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      if (tab === 'chosen' && !item.chosen) return false
      if (tab === 'empty' && item.variants.length > 0) return false
      if (!needle) return true
      return [
        item.name,
        item.note,
        item.request?.destinationCityName,
        item.request?.departureCityName,
        item.request ? formatRequestId(item.request.id) : item.key,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    })
  }, [items, tab, query])

  const handleExport = () => {
    downloadXlsxTable('travelmatch-collections', 'Подборки', [
      ['Подборка', 'Заявка', 'Направление', 'Даты', 'Вариантов', 'Выбран', 'Цена от, ₽'],
      ...visible.map((item) => [
        item.name,
        item.request ? formatRequestId(item.request.id) : '—',
        item.request ? `${item.request.departureCityName} → ${item.request.destinationCityName}` : '—',
        item.request
          ? formatDateRangeShort(item.request.departureDate, item.request.returnDate)
          : '—',
        item.variants.length,
        item.chosen ? `V-${String(item.chosen).padStart(3, '0')}` : '—',
        item.variants.length
          ? Math.min(...item.variants.map((variant) => variant.cost?.perPerson ?? Infinity))
          : '',
      ]),
    ])
    toast('Подборки выгружены в XLSX', 'success')
  }

  const openRename = (item) => {
    setRenameTarget(item)
    setRenameValue(item.name)
  }

  const submitRename = (event) => {
    event.preventDefault()
    const value = renameValue.trim()
    if (!value) {
      toast('Название подборки не может быть пустым', 'error')
      return
    }
    renameCollection(renameTarget.key, value)
    setRenameTarget(null)
    toast('Подборка переименована', 'success')
  }

  const submitDelete = () => {
    deleteCollection(deleteTarget.key)
    setDeleteTarget(null)
    toast('Подборка удалена', 'success')
  }

  const submitCreate = (event) => {
    event.preventDefault()
    const name = createForm.name.trim()
    if (!name) {
      setCreateError('Укажите название подборки.')
      return
    }
    createManualCollection({ name, note: createForm.note.trim() })
    setCreateOpen(false)
    setCreateForm({ name: '', note: '' })
    setCreateError('')
    toast(`Подборка «${name}» создана`, 'success')
  }

  if (loading && !requests.length) {
    return <PageLoading title="Загружаем подборки" description="Собираем сохранённые варианты." />
  }

  return (
    <section>
      <PageHeader
        breadcrumbs={[{ label: 'Работа', to: '/requests' }, { label: 'Подборки' }]}
        title="Подборки"
        subtitle="Сохранённые наборы вариантов по заявкам. Здесь можно вернуться к сравнению, выбрать вариант или сформировать заявку."
        actions={
          <>
            <Button variant="secondary" icon="download" onClick={handleExport}>
              Выгрузить XLSX
            </Button>
            <Button
              icon="plus"
              onClick={() => {
                setCreateForm({ name: '', note: '' })
                setCreateError('')
                setCreateOpen(true)
              }}
            >
              Новая подборка
            </Button>
          </>
        }
      />

      <ApiErrorNotice title="Не удалось загрузить подборки" />

      <div className="row--between" style={{ marginBottom: 14, gap: 12, flexWrap: 'wrap' }}>
        <div className="pill-tabs">
          {TABS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={tab === item.id ? 'is-on' : ''}
              onClick={() => setTab(item.id)}
            >
              {item.label} · {counts[item.id]}
            </button>
          ))}
        </div>
        <label className="search" style={{ maxWidth: 300, height: 32 }}>
          <Icon name="search" size="sm" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по подборкам и направлениям"
            aria-label="Поиск по подборкам"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        !errorInfo && (
          <div className="card card--pad">
            <EmptyState
              icon="folder"
              title={items.length === 0 ? 'Подборок пока нет' : 'Ничего не найдено'}
              description={
                items.length === 0
                  ? 'Подборка создаётся автоматически при первом сохранении варианта или вручную — например, чтобы собрать идеи для будущей поездки.'
                  : 'Измените запрос или выберите другую вкладку.'
              }
              actions={
                items.length === 0 ? (
                  <Button onClick={() => navigate('/requests')}>К заявкам</Button>
                ) : (
                  <Button variant="secondary" onClick={() => setQuery('')}>
                    Сбросить поиск
                  </Button>
                )
              }
            />
          </div>
        )
      ) : (
        <div className="colgrid">
          {visible.map((item) => {
            const bestVariant = item.variants.reduce(
              (min, variant) =>
                (variant.cost?.perPerson ?? Infinity) < (min?.cost?.perPerson ?? Infinity)
                  ? variant
                  : min,
              null,
            )
            const worst = item.variants.length
              ? Math.max(...item.variants.map((v) => v.cost?.perPerson ?? 0))
              : 0

            return (
              <article className="coll" key={item.key}>
                <div className="coll__head">
                  <div className="coll__ic">
                    <Icon name="folder" />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="coll__name">{item.name}</div>
                    <div className="coll__meta">
                      {item.request
                        ? `${item.request.destinationCityName} · ${formatDateRangeShort(
                            item.request.departureDate,
                            item.request.returnDate,
                          )}`
                        : item.note || 'Ручная подборка'}
                    </div>
                  </div>
                  <span className={item.chosen ? 'badge badge--ok' : 'badge'}>
                    <span className="dot" />
                    {item.chosen ? 'Выбран' : item.variants.length ? 'Черновик' : 'Пустая'}
                  </span>
                </div>

                <div className="coll__body">
                  {item.variants.length > 0 ? (
                    <>
                      <div className="coll__thumbs">
                        {item.variants.slice(0, 3).map((variant) => (
                          <div className="coll__thumb" key={variant.id}>
                            <span>{formatMoney(variant.cost.perPerson)} ₽</span>
                          </div>
                        ))}
                      </div>
                      <div className="coll__row">
                        <Icon name="bookmark" size="sm" />
                        Вариантов: <b>{item.variants.length}</b>
                        {item.chosen ? (
                          <span>
                            {' '}
                            · выбран{' '}
                            <b>V-{String(item.chosen).padStart(3, '0')}</b>
                          </span>
                        ) : null}
                      </div>
                      <div className="coll__row">
                        <Icon name="ruble" size="sm" />
                        Стоимость: от <b>{formatMoney(bestVariant?.cost?.perPerson ?? 0)} ₽</b> до{' '}
                        <b>{formatMoney(worst)} ₽</b>
                      </div>
                    </>
                  ) : (
                    <div className="coll__row" style={{ color: 'var(--tm-text-3)' }}>
                      <Icon name="info" size="sm" />
                      {item.manual
                        ? 'Пока пусто: сохраните варианты в заявке, чтобы наполнить подборку.'
                        : 'Сохранённых вариантов пока нет — откройте заявку и отметьте подходящие.'}
                    </div>
                  )}
                </div>

                <div className="coll__foot">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon="edit"
                    onClick={() => openRename(item)}
                    title="Переименовать"
                  >
                    Переименовать
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="close"
                    onClick={() => setDeleteTarget(item)}
                    title="Удалить подборку"
                  >
                    Удалить
                  </Button>
                  <span style={{ flex: 1 }} />
                  {item.request ? (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/collections/${item.request.id}`)}
                      >
                        Открыть
                      </Button>
                      <Button
                        size="sm"
                        icon="check"
                        onClick={() => navigate(`/requests/${item.request.id}/program`)}
                      >
                        Сформировать заявку
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" icon="plus" onClick={() => navigate('/requests')}>
                      Добавить варианты
                    </Button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Переименовать подборку"
        subtitle="Название увидят коллеги, которым доступна заявка."
        icon="edit"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>
              Отмена
            </Button>
            <Button onClick={submitRename}>Сохранить</Button>
          </>
        }
      >
        <form onSubmit={submitRename}>
          <label className="field">
            <span className="field__label">Название подборки</span>
            <input
              className="input"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              placeholder="Например: Петербург · ноябрь 2026"
              autoFocus
            />
          </label>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Удалить подборку?"
        icon="alert"
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Отмена
            </Button>
            <Button variant="danger" onClick={submitDelete}>
              Удалить подборку
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Подборка <b>«{deleteTarget?.name}»</b> будет удалена.
          {deleteTarget?.request
            ? ` Заявка ${formatRequestId(deleteTarget.request.id)} останется, события сохранятся в истории.`
            : ' Заявки и события в истории не затрагиваются.'}
        </p>
        <Alert tone="warning">Действие нельзя отменить.</Alert>
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Новая подборка"
        subtitle="Ручная подборка для идей и будущих поездок — наполните её, сохраняя варианты."
        icon="folder"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Отмена
            </Button>
            <Button onClick={submitCreate}>Создать подборку</Button>
          </>
        }
      >
        <form onSubmit={submitCreate}>
          <label className="field">
            <span className="field__label">Название подборки *</span>
            <input
              className="input"
              value={createForm.name}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, name: event.target.value }))}
              placeholder="Сочи · февраль 2027"
              autoFocus
            />
          </label>
          <label className="field" style={{ marginTop: 12 }}>
            <span className="field__label">
              Заметка <span className="muted">— необязательно</span>
            </span>
            <input
              className="input"
              value={createForm.note}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, note: event.target.value }))}
              placeholder="Собрать идеи для весенней поездки отдела"
            />
          </label>
          {createError ? <div className="field__hint">{createError}</div> : null}
        </form>
      </Modal>
    </section>
  )
}

export default CollectionsPage
