import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import Icon from '../../components/common/Icon/Icon.jsx'
import CompareBar from '../../components/domain/CompareBar/CompareBar.jsx'
import CompareLimitModal from '../../components/domain/CompareLimitModal/CompareLimitModal.jsx'
import VariantList from '../../components/domain/VariantList/VariantList.jsx'
import { TRANSFER_TYPE } from '../../data/dictionaries.js'
import { formatApiError } from '../../utils/apiErrors.js'
import { canViewFilters } from '../../utils/roles.js'
import {
  formatDateRangeShort,
  formatDuration,
  formatMoney,
  formatRequestId,
  formatVariantId,
  plural,
} from '../../utils/format.js'
import { validateMaxPrice } from '../../utils/validation.js'

const STEPS = ['Параметры', 'Варианты', 'Сравнение', 'Итог и заявка']
const CURRENT_STEP = 2
const INITIAL_FILTERS = { maxPrice: '', transfer: '', sort: 'price', hideOver: false }
const TRANSFER_OPTIONS = [
  { value: '', label: 'Любой трансфер' },
  ...Object.entries(TRANSFER_TYPE).map(([value, label]) => ({ value, label })),
]

const SKELETON_KEYS = ['sk-1', 'sk-2']

function VariantsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { toast } = useToast()
  const { user } = useAuth()
  const {
    directions,
    loading: globalLoading,
    getRequest,
    getDirection,
    getVariants,
    getSelectedIds,
    getSavedIds,
    getChosenVariantId,
    toggleCompare,
    saveVariant,
    generateOptions,
    maxCompare,
    getOperation,
    errorInfo,
    refresh,
  } = useTrip()

  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [limitOpen, setLimitOpen] = useState(false)
  const [loadError, setLoadError] = useState(null)
  const [loadKind, setLoadKind] = useState(location.state?.justSearched ? 'search' : null)
  const attempted = useRef({})
  const generatingRef = useRef(false)
  const generateOperation = getOperation(`generate:${Number(id)}`)
  const generating = generateOperation.status === 'loading'

  const request = getRequest(id)
  const allVariants = request ? getVariants(request.id) : []
  const selectedIds = request ? getSelectedIds(request.id) : []
  const savedIds = request ? getSavedIds(request.id) : []
  const chosenVariantId = request ? getChosenVariantId(request.id) : null
  const variantTotal = allVariants.length
  const loading = Boolean(loadKind) || generating || globalLoading

  const runGenerate = useCallback(
    async (requestId, { retry = false } = {}) => {
      if (generatingRef.current || generating) return
      generatingRef.current = true
      setLoadError(null)
      if (retry) attempted.current[requestId] = false
      attempted.current[requestId] = true

      try {
        await generateOptions(requestId)
        setLoadKind('retry')
      } catch (generateError) {
        setLoadError(formatApiError(generateError))
      } finally {
        generatingRef.current = false
      }
    },
    [generateOptions, generating],
  )

  useEffect(() => {
    if (!request || globalLoading || loadError || generating || loadKind) return
    if (allVariants.length || attempted.current[request.id]) return
    runGenerate(request.id)
  }, [allVariants.length, globalLoading, loadError, generating, loadKind, request, runGenerate])

  useEffect(() => {
    if (!loadKind || !request) return undefined

    const timer = window.setTimeout(() => {
      setLoadKind(null)
      if (loadKind === 'search') {
        toast(`Найдено вариантов: ${variantTotal}`, 'success')
      }
      if (loadKind === 'retry') toast('Варианты получены', 'success')
    }, 1200)

    return () => window.clearTimeout(timer)
  }, [loadKind, request, variantTotal, toast])

  if (!request && globalLoading) {
    return (
      <div className="content__inner">
        <div className="card card--pad" style={{ textAlign: 'center' }}>
          <div className="loadbox">
            <div className="spinner" aria-hidden="true" />
            <div style={{ fontWeight: 600 }}>Загружаем заявку…</div>
            <div className="muted">Параметры и варианты получаем из API.</div>
          </div>
        </div>
      </div>
    )
  }

  if (!request) {
    return (
      <div className="content__inner">
        <div className="card">
          <div className="empty">
            <div
              className="empty__ic"
              style={
                errorInfo
                  ? { background: 'var(--tm-err-bg)', color: 'var(--tm-err)' }
                  : undefined
              }
            >
              <Icon name={errorInfo ? 'alert' : 'clipboard'} />
            </div>
            <h3>{errorInfo ? 'Не удалось загрузить заявку' : 'Заявка не найдена'}</h3>
            <p>
              {errorInfo
                ? formatApiError(errorInfo)
                : 'Возможно, заявка была удалена или ссылка неверна.'}
            </p>
            <div className="row" style={{ justifyContent: 'center' }}>
              {errorInfo && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={refresh}
                  disabled={globalLoading}
                >
                  <Icon name="refresh" size="sm" />
                  Повторить
                </button>
              )}
              <button type="button" className="btn" onClick={() => navigate('/requests')}>
                К списку заявок
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const destination = getDirection(request.destinationCityId)
  const origin = getDirection(request.originCityId)
  const prefill = {
    initiatorId: request.initiatorId,
    originCityId: request.originCityId,
    destinationCityId: request.destinationCityId,
    departureDate: request.departureDate,
    returnDate: request.returnDate,
    peopleCount: request.peopleCount,
    budgetPerPerson: request.budgetPerPerson,
    allowOverBudget: request.allowOverBudget,
    travelStyle: request.travelStyle,
  }

  const maxPriceError = validateMaxPrice(filters.maxPrice)
  const budgetPerPerson = request.budgetPerPerson
  const groupBudget = budgetPerPerson === null ? null : budgetPerPerson * request.peopleCount

  const variants = allVariants
    .filter((variant) => {
      const perPerson = variant.cost?.perPerson ?? 0
      const maxPrice = maxPriceError ? null : Number(filters.maxPrice) || null
      if (maxPrice && perPerson > maxPrice) return false
      if (filters.transfer && variant.transfer?.type !== filters.transfer) return false
      if (filters.hideOver && budgetPerPerson !== null && perPerson > budgetPerPerson) {
        return false
      }
      return true
    })
    .sort((a, b) => {
      if (filters.sort === 'price') return a.cost.perPerson - b.cost.perPerson
      if (filters.sort === 'priceDesc') return b.cost.perPerson - a.cost.perPerson
      if (budgetPerPerson === null) return a.cost.perPerson - b.cost.perPerson
      return (
        Math.abs(a.cost.perPerson - budgetPerPerson) -
        Math.abs(b.cost.perPerson - budgetPerPerson)
      )
    })

  const filterCount = [
    filters.maxPrice !== '',
    filters.transfer !== '',
    filters.sort !== 'price',
    filters.hideOver,
  ].filter(Boolean).length

  const showEmpty = !loadError && variantTotal > 0 && variants.length === 0
  const suggestedDirections = directions
    .filter(
      (direction) =>
        direction.id !== request.destinationCityId && direction.id !== request.originCityId,
    )
    .slice(0, 3)

  const originName = origin?.city ?? request.departureCityName ?? '—'
  const destinationName = destination?.city ?? request.destinationCityName ?? '—'
  const dates = formatDateRangeShort(request.departureDate, request.returnDate)
  const duration = formatDuration(request.departureDate, request.returnDate)

  const handleChange = (event) => {
    const { name, value } = event.target
    setFilters((prev) => ({ ...prev, [name]: value }))
  }

  const toggleHideOver = () => {
    setFilters((prev) => ({ ...prev, hideOver: !prev.hideOver }))
  }

  const resetFilters = () => setFilters(INITIAL_FILTERS)

  const handleToggleCompare = (variantId) => {
    const inCompare = selectedIds.includes(variantId)

    if (!inCompare && selectedIds.length >= maxCompare) {
      setLimitOpen(true)
      return
    }

    toggleCompare(request.id, variantId)

    if (inCompare) {
      toast(`Вариант ${formatVariantId(variantId)} убран из сравнения`)
    } else {
      toast(`Вариант добавлен в сравнение (${selectedIds.length + 1} из ${maxCompare})`)
    }
  }

  const handleSaveVariant = async (variantId) => {
    if (savedIds.includes(variantId)) {
      toast('Вариант уже добавлен в черновик выбора')
      return
    }

    try {
      await saveVariant(request.id, variantId)
      toast(`Вариант ${formatVariantId(variantId)} добавлен в черновик выбора`, 'success')
    } catch (saveError) {
      toast(formatApiError(saveError), 'error')
    }
  }

  const handleEditParams = (overrides = {}) => {
    navigate('/requests/new', { state: { prefill: { ...prefill, ...overrides } } })
  }

  const handleRetry = () => {
    runGenerate(request.id, { retry: true })
  }

  const header = (mode) => (
    <div className="row--between pagehead" style={{ alignItems: 'flex-start', marginBottom: 16 }}>
      <div>
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link to="/requests">Заявки</Link>
          <Icon name="chevron-right" size="sm" />
          <Link to={`/requests/${request.id}`}>{formatRequestId(request.id)}</Link>
          <Icon name="chevron-right" size="sm" />
          <span>Варианты</span>
        </nav>
        <h1 className="h1">{mode === 'loading' ? 'Подбираем варианты' : 'Варианты поездки'}</h1>
        <div className="sub" style={{ marginTop: 6, maxWidth: 640 }}>
          {mode === 'loading'
            ? 'Проверяем даты, состав компонентов и стоимость по справочнику предложений.'
            : 'Собраны из справочника предложений по датам и предпочтениям. Сравните состав и стоимость, затем сохраните подходящие.'}
        </div>
      </div>
      {mode === 'ready' && (
        <div className="row head-actions">
          {canViewFilters(user) && (
            <button type="button" className="btn" onClick={() => navigate('/filters')}>
              <Icon name="filter" size="sm" />
              Фильтры
              {filterCount > 0 && <span className="badge">{filterCount}</span>}
            </button>
          )}
          <button type="button" className="btn" onClick={() => handleEditParams()}>
            <Icon name="edit" size="sm" />
            Параметры
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => navigate(`/collections/${request.id}`)}
          >
            <Icon name="folder" size="sm" />
            К подборке
          </button>
        </div>
      )}
    </div>
  )

  const steps = (
    <div className="steps">
      {STEPS.map((label, index) => {
        const number = index + 1
        const isDone = number < CURRENT_STEP
        const isCurrent = number === CURRENT_STEP
        const classes = `step${isDone ? ' is-done' : ''}${isCurrent ? ' is-current' : ''}`
        return (
          <Fragment key={label}>
            <span className={classes}>
              <span className="step__n">{isDone ? '✓' : number}</span>
              {label}
            </span>
            {index < STEPS.length - 1 && <span className="step__line" />}
          </Fragment>
        )
      })}
    </div>
  )

  const paramsBar = (
    <div
      className="card card--pad"
      style={{
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        flexWrap: 'wrap',
      }}
    >
      <span className="chip">
        <b>{originName}</b>
        <Icon name="arrow-right" size="sm" />
        <b>{destinationName}</b>
      </span>
      <span className="chip">
        <Icon name="calendar" size="sm" />
        {dates} · {duration}
      </span>
      <span className="chip">
        <Icon name="users" size="sm" />
        {request.peopleCount} {plural(request.peopleCount, ['человек', 'человека', 'человек'])}
      </span>
      <span className="chip">
        <Icon name="ruble" size="sm" />
        {budgetPerPerson === null
          ? 'Бюджет не ограничен'
          : `${formatMoney(budgetPerPerson)} / чел · ${formatMoney(groupBudget)} на группу`}
      </span>
      <button
        type="button"
        className="btn btn--sm btn--ghost"
        style={{ marginLeft: 'auto' }}
        onClick={() => handleEditParams()}
      >
        <Icon name="edit" size="sm" />
        Изменить параметры
      </button>
    </div>
  )

  if (loading) {
    return (
      <div className="content__inner">
        {header('loading')}
        {steps}
        {paramsBar}
        <div className="gap16" />
        <div className="card card--pad" style={{ textAlign: 'center' }}>
          <div className="loadbox">
            <div className="spinner" aria-hidden="true" />
            <div style={{ fontWeight: 600 }}>Ищем подходящие варианты…</div>
            <div className="muted">Обычно занимает 3–5 секунд</div>
            <div className="progress" style={{ maxWidth: 420 }}>
              <i />
            </div>
            <div className="muted">Проверяем предложения из справочника</div>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => navigate(`/requests/${request.id}`)}
            >
              Отменить подбор
            </button>
          </div>
        </div>
        <div className="gap16" />
        <div className="offgrid">
          {SKELETON_KEYS.map((key) => (
            <div key={key} className="sk--card">
              <div className="sk sk--media" />
              <div
                style={{
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div className="sk sk--line" style={{ width: '60%' }} />
                <div className="sk sk--line" style={{ width: '40%' }} />
                <div className="sk sk--line" style={{ width: '85%' }} />
                <div className="sk sk--line" style={{ width: '75%' }} />
                <div className="sk sk--line" style={{ width: '50%' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="content__inner">
        {header('error')}
        {steps}
        {paramsBar}
        <div className="gap16" />
        <div className="card">
          <div className="empty">
            <div
              className="empty__ic"
              style={{ background: 'var(--tm-err-bg)', color: 'var(--tm-err)' }}
            >
              <Icon name="alert" />
            </div>
            <h3>Не удалось получить варианты</h3>
            <p>
              Сервис подбора временно недоступен. Параметры поездки сохранены — повторите попытку
              через минуту.
            </p>
            <div className="row" style={{ justifyContent: 'center', marginBottom: 14 }}>
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleRetry}
                disabled={generating}
              >
                <Icon name="refresh" size="sm" />
                Повторить
              </button>
              <button type="button" className="btn" onClick={() => handleEditParams()}>
                Изменить параметры
              </button>
            </div>
            <div className="httpline">{loadError}</div>
          </div>
        </div>
      </div>
    )
  }

  const filterBar = (
    <div
      className="card card--pad"
      style={{
        padding: '12px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        flexWrap: 'wrap',
      }}
    >
      <input
        className={`input${maxPriceError ? ' is-invalid' : ''}`}
        style={{ width: 150, height: 32 }}
        name="maxPrice"
        type="number"
        min={1}
        placeholder="Макс. цена, ₽"
        aria-label="Максимальная цена на человека"
        value={filters.maxPrice}
        onChange={handleChange}
        title={maxPriceError || undefined}
      />
      <select
        className="input"
        style={{ width: 170, height: 32 }}
        name="transfer"
        aria-label="Тип трансфера"
        value={filters.transfer}
        onChange={handleChange}
      >
        {TRANSFER_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        className="input"
        style={{ width: 180, height: 32 }}
        name="sort"
        aria-label="Сортировка вариантов"
        value={filters.sort}
        onChange={handleChange}
      >
        <option value="price">Сначала дешевле</option>
        <option value="priceDesc">Сначала дороже</option>
        <option value="closest">Ближе к бюджету</option>
      </select>
      <button
        type="button"
        className="row"
        style={{
          gap: 8,
          padding: 0,
          border: 0,
          background: 'none',
          color: 'var(--tm-text-2)',
          fontSize: 12.5,
          cursor: 'pointer',
        }}
        aria-pressed={filters.hideOver}
        onClick={toggleHideOver}
      >
        <span className={`switch${filters.hideOver ? ' is-on' : ''}`} aria-hidden="true" />
        Скрыть превышающие бюджет
      </button>
      <span className="muted" style={{ marginLeft: 'auto' }}>
        Найдено <b>{variants.length} из {variantTotal}</b>
      </span>
      <button type="button" className="btn btn--sm btn--ghost" onClick={resetFilters}>
        Сбросить фильтры
      </button>
    </div>
  )

  let content
  if (variantTotal === 0) {
    content = (
      <div className="card">
        <div className="empty">
          <div className="empty__ic">
            <Icon name="search" />
          </div>
          <h3>По этим параметрам вариантов нет</h3>
          <p>
            В справочнике нет подходящих предложений на выбранные даты. Расширьте даты поездки или
            выберите другое направление.
          </p>
          <div className="row" style={{ justifyContent: 'center', marginBottom: 16 }}>
            <button type="button" className="btn" onClick={() => handleEditParams()}>
              Изменить параметры
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleRetry}
              disabled={generating}
            >
              Повторить подбор
            </button>
          </div>
          {suggestedDirections.length > 0 && (
            <>
              <div className="muted" style={{ marginBottom: 8 }}>
                Быстрые направления
              </div>
              <div className="chips" style={{ justifyContent: 'center' }}>
                {suggestedDirections.map((direction, index) => (
                  <button
                    key={direction.id}
                    type="button"
                    className={`chip${index === 0 ? ' chip--on' : ''}`}
                    onClick={() => handleEditParams({ destinationCityId: direction.id })}
                  >
                    {direction.city}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    )
  } else if (showEmpty) {
    content = (
      <div className="card">
        <div className="empty">
          <div className="empty__ic">
            <Icon name="filter" />
          </div>
          <h3>Под фильтры ничего не подошло</h3>
          <p>
            Сбросьте фильтры или измените параметры поездки — подходящие варианты появятся снова.
          </p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn--primary" onClick={resetFilters}>
              Сбросить фильтры
            </button>
            <button type="button" className="btn" onClick={() => handleEditParams()}>
              Изменить параметры
            </button>
          </div>
        </div>
      </div>
    )
  } else {
    content = (
      <VariantList
        variants={variants}
        selectedIds={selectedIds}
        savedIds={savedIds}
        selectedVariantId={chosenVariantId}
        peopleCount={request.peopleCount}
        budgetPerPerson={budgetPerPerson}
        onToggleSelect={handleToggleCompare}
        onSave={handleSaveVariant}
        onOpen={(variantId) => navigate(`/requests/${request.id}/variants/${variantId}`)}
      />
    )
  }

  return (
    <div className="content__inner">
      {header('ready')}
      {steps}
      {paramsBar}
      {variantTotal > 0 && (
        <>
          <div className="gap12" />
          {filterBar}
        </>
      )}
      <div className="gap16" />
      {content}
      <CompareBar requestId={request.id} />
      <CompareLimitModal
        requestId={request.id}
        open={limitOpen}
        onClose={() => setLimitOpen(false)}
        onCompare={() => {
          setLimitOpen(false)
          navigate(`/requests/${request.id}/compare`)
        }}
      />
    </div>
  )
}

export default VariantsPage
