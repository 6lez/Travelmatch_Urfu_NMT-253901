import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useToast } from '../../context/useToast.js'
import { useTrip } from '../../context/useTrip.js'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { formatApiError } from '../../utils/apiErrors.js'
import { downloadXlsxTable } from '../../utils/export.js'
import {
  formatDateRangeShort,
  formatMoney,
  formatRequestId,
  getInitials,
} from '../../utils/format.js'
import { canConfirmApplication } from '../../utils/roles.js'
import styles from './RequestsPage.module.css'

const PAGE_SIZE = 10

const INITIAL_FILTERS = { status: '', destinationCityId: '', search: '' }

const STATUS_FILTERS = [
  { value: '', label: 'Все статусы' },
  { value: 'VARIANTS_READY', label: 'Подбор вариантов' },
  { value: 'DRAFT', label: 'Черновик' },
  { value: 'SELECTED', label: 'Вариант выбран' },
  { value: 'APPROVED', label: 'Согласовано' },
  { value: 'REJECTED', label: 'Отклонено' },
]

const STATUS_META = {
  DRAFT: { label: 'Черновик', tone: '' },
  VARIANTS_READY: { label: 'Подбор вариантов', tone: 'info' },
  SELECTED: { label: 'Вариант выбран', tone: 'ok' },
  APPROVED: { label: 'Согласовано', tone: 'ok' },
  REJECTED: { label: 'Отклонено', tone: 'err' },
}

const MONTHS = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
]

function statusMeta(status) {
  return STATUS_META[status] ?? { label: status || '—', tone: '' }
}

function collectionName(request) {
  const date = request.departureDate ? new Date(request.departureDate) : null
  if (!date || Number.isNaN(date.getTime())) return request.destinationCityName
  return `${request.destinationCityName} · ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

function RequestsPage() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const {
    requests,
    directions,
    loading,
    error,
    errorInfo,
    refresh,
    getEmployee,
    getVariants,
    getSavedIds,
    getCollectionMeta,
    confirmApplication,
  } = useTrip()
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [page, setPage] = useState(1)
  const [approvingId, setApprovingId] = useState(null)
  const canConfirm = canConfirmApplication(user)

  const handleApprove = async (request) => {
    setApprovingId(request.id)
    try {
      await confirmApplication(request.id)
      toast(`Заявка ${formatRequestId(request.id)} согласована`, 'success')
    } catch (approveError) {
      toast(formatApiError(approveError), 'error')
    } finally {
      setApprovingId(null)
    }
  }

  const updateFilters = (next) => {
    setFilters(next)
    setPage(1)
  }

  const resetFilters = () => updateFilters(INITIAL_FILTERS)

  const filtered = useMemo(
    () =>
      requests.filter((request) => {
        if (filters.status && request.status !== filters.status) return false
        if (
          filters.destinationCityId &&
          request.destinationCityId !== Number(filters.destinationCityId)
        ) {
          return false
        }
        if (filters.search.trim()) {
          const employee = getEmployee(request.initiatorId)
          const haystack = [
            employee?.fullName,
            employee?.department,
            request.departureCityName,
            request.destinationCityName,
            formatRequestId(request.id),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!haystack.includes(filters.search.trim().toLowerCase())) return false
        }
        return true
      }),
    [requests, filters, getEmployee],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const collections = requests.map((request) => {
    const variants = getVariants(request.id)
    return { request, variants, name: collectionName(request) }
  })

  const inWork = requests.filter((request) =>
    ['DRAFT', 'VARIANTS_READY'].includes(request.status),
  ).length
  const completed = requests.filter((request) =>
    ['SELECTED', 'APPROVED'].includes(request.status),
  ).length

  const kpi = [
    { label: 'Всего заявок', value: requests.length, hint: 'за текущий месяц' },
    { label: 'В работе', value: inWork, hint: 'подбор и черновик' },
    {
      label: 'Подборок',
      value: requests.filter(
        (request) =>
          !getCollectionMeta(request.id)?.deleted &&
          (getSavedIds(request.id).length > 0 || Boolean(getCollectionMeta(request.id))),
      ).length,
      hint: 'сохранённые варианты',
    },
    { label: 'Завершено', value: completed, hint: 'вариант выбран' },
  ]

  const hasFilters = Boolean(filters.status || filters.destinationCityId || filters.search.trim())

  const handleExport = () => {
    const rows = [
      [
        'Заявка',
        'Сотрудник',
        'Подразделение',
        'Направление',
        'Даты',
        'Люди',
        'Бюджет, ₽/чел.',
        'Бюджет на группу, ₽',
        'Статус',
      ],
      ...filtered.map((request) => {
        const employee = getEmployee(request.initiatorId)
        return [
          formatRequestId(request.id),
          employee?.fullName ?? '—',
          employee?.department ?? '—',
          `${request.departureCityName} → ${request.destinationCityName}`,
          formatDateRangeShort(request.departureDate, request.returnDate),
          request.peopleCount,
          request.budgetPerPerson ?? '',
          request.budgetPerPerson ? request.budgetPerPerson * request.peopleCount : '',
          statusMeta(request.status).label,
        ]
      }),
    ]

    downloadXlsxTable('travelmatch-requests', 'Заявки', rows)
  }

  if (loading && !requests.length && !error && !errorInfo) {
    return (
      <PageLoading title="Загружаем заявки" description="Список и статусы получаем из FastAPI." />
    )
  }

  const firstCollection = collections[0] ?? null

  return (
    <div className="content__inner">
      <div className="row--between pagehead" style={{ alignItems: 'flex-start', marginBottom: 16 }}>
        <div>
          <h1 className="h1">Заявки</h1>
          <div className="sub" style={{ marginTop: 6, maxWidth: 640 }}>
            Подбор и сравнение корпоративных поездок: параметры, варианты, подборки и согласование.
          </div>
        </div>
        <div className="row head-actions">
          <button type="button" className="btn btn--ghost" onClick={handleExport}>
            <Icon name="download" size="sm" />
            Экспорт
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate('/requests/new')}
            disabled={loading}
          >
            <Icon name="plus" size="sm" />
            Новая заявка
          </button>
        </div>
      </div>

      {(error || errorInfo) && (
        <div className="card" style={{ marginBottom: 16 }}>
          <ErrorState
            error={errorInfo ?? error}
            title="Не удалось получить данные из SQLite через API"
            onRetry={refresh}
            retrying={loading}
            hint={`Проверьте, что FastAPI запущен и в нём настроен CORS для ${window.location.origin}.`}
          />
        </div>
      )}

      <div className="kpi">
        {kpi.map((item) => (
          <div className="kpi__c" key={item.label}>
            <div className="kpi__l">{item.label}</div>
            <div className="kpi__v">{item.value}</div>
            <div className="muted" style={{ marginTop: 2 }}>
              {item.hint}
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card__head" style={{ gap: 10 }}>
          <div className="search" style={{ maxWidth: 320, height: 32 }}>
            <Icon name="search" size="sm" />
            <input
              type="search"
              value={filters.search}
              onChange={(event) => updateFilters({ ...filters, search: event.target.value })}
              placeholder="Поиск по сотруднику или направлению"
              aria-label="Поиск по сотруднику или направлению"
            />
          </div>
          <select
            className="input"
            style={{ width: 170, height: 32 }}
            value={filters.status}
            onChange={(event) => updateFilters({ ...filters, status: event.target.value })}
            aria-label="Статус заявки"
          >
            {STATUS_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            className="input"
            style={{ width: 180, height: 32 }}
            value={filters.destinationCityId}
            onChange={(event) =>
              updateFilters({ ...filters, destinationCityId: event.target.value })
            }
            aria-label="Направление"
          >
            <option value="">Все направления</option>
            {directions.map((direction) => (
              <option key={direction.id} value={direction.id}>
                {direction.city}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            style={{ marginLeft: 'auto' }}
            onClick={resetFilters}
            disabled={!hasFilters}
          >
            Сбросить фильтры
          </button>
        </div>

        {pageRows.length ? (
          <>
            <div className={styles.tableWrap}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Заявка</th>
                    <th>Сотрудник</th>
                    <th>Направление</th>
                    <th>Даты</th>
                    <th>Люди</th>
                    <th>Бюджет</th>
                    <th>Статус</th>
                    <th aria-label="Действие" />
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((request) => {
                    const employee = getEmployee(request.initiatorId)
                    const meta = statusMeta(request.status)
                    const groupBudget = request.budgetPerPerson
                      ? request.budgetPerPerson * request.peopleCount
                      : null

                    return (
                      <tr key={request.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{formatRequestId(request.id)}</div>
                          <div className="muted">{employee?.department ?? '—'}</div>
                        </td>
                        <td>
                          <div className="row" style={{ gap: 8 }}>
                            <span className="user-chip__av" aria-hidden="true">
                              {getInitials(employee?.fullName ?? '')}
                            </span>
                            <div>
                              <div style={{ fontSize: 13 }}>{employee?.fullName ?? '—'}</div>
                              <div className="muted">инициатор</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {request.departureCityName} → <b>{request.destinationCityName}</b>
                        </td>
                        <td className="nowrap">
                          {formatDateRangeShort(request.departureDate, request.returnDate)}
                        </td>
                        <td className="nowrap">{request.peopleCount} чел.</td>
                        <td className="nowrap">
                          {request.budgetPerPerson ? formatMoney(request.budgetPerPerson) : '—'}
                          <div className="muted">
                            {groupBudget ? `${formatMoney(groupBudget)} на группу` : 'без бюджета'}
                          </div>
                        </td>
                        <td>
                          <span className={`badge${meta.tone ? ` badge--${meta.tone}` : ''}`}>
                            <span className="dot" />
                            {meta.label}
                          </span>
                        </td>
                        <td className="tar">
                          <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                            {canConfirm && request.applicationStatus === 'created' && (
                              <button
                                type="button"
                                className="btn btn--sm btn--primary"
                                onClick={() => handleApprove(request)}
                                disabled={approvingId === request.id}
                              >
                                {approvingId === request.id ? 'Согласовываем…' : 'Дать добро'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn--sm"
                              onClick={() => navigate(`/requests/${request.id}`)}
                            >
                              Открыть
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div
              className="row--between"
              style={{ padding: '12px 14px', borderTop: '1px solid var(--tm-border)' }}
            >
              <span className="muted">
                Показано {filtered.length} из {requests.length} заявок
              </span>
              <div className="row">
                <button
                  type="button"
                  className="btn btn--sm btn--icon"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  aria-label="Предыдущая страница"
                >
                  <Icon name="arrow-left" size="sm" />
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--icon"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  aria-label="Следующая страница"
                >
                  <Icon name="arrow-right" size="sm" />
                </button>
              </div>
            </div>
          </>
        ) : (
          !(error || errorInfo) && (
            <div className="empty">
              <div className="empty__ic">
                <Icon name="search" size="lg" />
              </div>
              <h3>Заявок не найдено</h3>
              <p>
                По запросу{' '}
                {filters.search.trim() ? `«${filters.search.trim()}»` : 'с этими условиями'} ничего
                нет. Измените условие поиска или создайте новую заявку — параметры поездки займут
                около минуты.
              </p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn" onClick={resetFilters}>
                  Сбросить фильтры
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => navigate('/requests/new')}
                >
                  <Icon name="plus" size="sm" />
                  Создать заявку
                </button>
              </div>
            </div>
          )
        )}
      </div>

      <div style={{ height: 16 }} />

      <div className="cols cols--2">
        <div className="card card--pad">
          <div className="row--between">
            <h2 className="h2">Подборки заявок</h2>
            <Link to="/collections" className="sub">
              Все подборки →
            </Link>
          </div>
          <p className="muted" style={{ margin: '6px 0 12px' }}>
            Сохранённые варианты поездок, из которых выбирается итоговая программа.
          </p>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            {collections.map((collection) => (
              <button
                type="button"
                className="chip chip--on"
                key={collection.request.id}
                onClick={() => navigate(`/collections/${collection.request.id}`)}
              >
                <Icon name="folder" size="sm" />
                {collection.name} · {collection.variants.length || 'нет'} вар.
              </button>
            ))}
            {collections.length === 0 && <span className="muted">Подборок пока нет.</span>}
          </div>
        </div>

        <div className="card card--pad">
          <h2 className="h2">Что дальше</h2>
          <p className="muted" style={{ margin: '6px 0 10px' }}>
            Чтобы получить итоговую программу, откройте заявку и выберите вариант в подборке.
          </p>
          {firstCollection ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => navigate(`/collections/${firstCollection.request.id}`)}
            >
              Открыть подборку {formatRequestId(firstCollection.request.id)}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => navigate('/requests/new')}
            >
              Создать заявку
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default RequestsPage
