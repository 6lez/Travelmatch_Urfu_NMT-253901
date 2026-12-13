import { Fragment, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import Button from '../../components/common/Button/Button.jsx'
import Card from '../../components/common/Card/Card.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import TripParamsForm from '../../components/domain/TripParamsForm/TripParamsForm.jsx'
import { CURRENT_EMPLOYEE_ID } from '../../data/dictionaries.js'
import { formatApiError } from '../../utils/apiErrors.js'
import { formatRequestId } from '../../utils/format.js'
import { todayIsoDate } from '../../utils/validation.js'

const STEPS = ['Параметры', 'Варианты', 'Сравнение', 'Итог и заявка']

function isoAfter(days) {
  const date = new Date(`${todayIsoDate()}T00:00:00`)
  date.setDate(date.getDate() + days)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function buildInitialValues(directions, prefill, user) {
  return {
    initiatorId: Number(user?.id) || CURRENT_EMPLOYEE_ID,
    originCityId: directions[0]?.id ?? '',
    destinationCityId: directions[1]?.id ?? directions[0]?.id ?? '',
    departureDate: isoAfter(7),
    returnDate: isoAfter(10),
    peopleCount: 12,
    budgetPerPerson: 52000,
    allowOverBudget: true,
    travelStyle: 'mixed',
    ...prefill,
  }
}

function RequestNewPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { toast } = useToast()
  const { user } = useAuth()
  const { directions, employees, loading, error, errorInfo, refresh, createRequest, getOperation } =
    useTrip()
  const prefill = location.state?.prefill
  const lastSubmit = useRef(null)
  const createOperation = getOperation('create')
  const submitting = createOperation.status === 'loading'

  const submit = (values, status) => {
    lastSubmit.current = { values, status }
    return createRequest(values, status)
  }

  const retrySubmit = () => {
    if (!lastSubmit.current || submitting) return
    submit(lastSubmit.current.values, lastSubmit.current.status)
  }

  const handleSubmit = async (values) => {
    try {
      const request = await submit(values, 'VARIANTS_READY')
      toast(`Заявка ${formatRequestId(request.id)} создана`, 'success')
      navigate(`/requests/${request.id}/variants`, { state: { justSearched: true } })
      if (request.generationError) {
        toast(`Заявка создана, но варианты не подобраны: ${request.generationError}`, 'error')
      }
    } catch (requestError) {
      toast(formatApiError(requestError), 'error')
    }
  }

  const handleSaveDraft = async (values) => {
    try {
      const request = await submit(values, 'DRAFT')
      toast('Параметры заявки сохранены', 'success')
      navigate(`/requests/${request.id}`)
    } catch (requestError) {
      toast(formatApiError(requestError), 'error')
    }
  }

  const header = (
    <div className="row--between pagehead" style={{ alignItems: 'flex-start', marginBottom: 16 }}>
      <div>
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link to="/requests">Заявки</Link>
          <Icon name="chevron-right" size="sm" />
          <Link to="/requests/new">Новая заявка</Link>
          <Icon name="chevron-right" size="sm" />
          <span>Параметры</span>
        </nav>
        <h1 className="h1">Параметры поездки</h1>
        <div className="sub" style={{ marginTop: 6, maxWidth: 640 }}>
          Задайте направление, даты и предпочтения — сервис соберёт варианты из справочника
          предложений.
        </div>
      </div>
      <div className="row head-actions">
        <button
          type="button"
          className="btn"
          onClick={() => navigate('/requests')}
          disabled={submitting}
        >
          Отмена
        </button>
        <button
          type="submit"
          form="trip-params-form"
          value="search"
          className="btn btn--primary"
          disabled={submitting}
        >
          <Icon name="search" size="sm" />
          Найти варианты
        </button>
      </div>
    </div>
  )

  if (loading) {
    return (
      <PageLoading title="Загружаем справочники" description="Направления получаем из FastAPI." />
    )
  }

  if (error || errorInfo) {
    return (
      <div>
        {header}
        <Card>
          <ErrorState
            error={errorInfo ?? error}
            title="Не удалось загрузить направления"
            onRetry={refresh}
            retrying={loading}
          />
        </Card>
      </div>
    )
  }

  return (
    <div>
      {header}

      <div className="steps">
        {STEPS.map((label, index) => {
          const number = index + 1
          const isDone = number < 1
          const isCurrent = number === 1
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

      {createOperation.status === 'error' && (
        <div className="alert alert--err" style={{ marginBottom: 16 }}>
          <Icon name="alert" />
          <div>
            <b>Не удалось отправить заявку.</b>
            <br />
            {formatApiError(createOperation.error)}
            <div style={{ marginTop: 8 }}>
              <Button size="sm" variant="secondary" loading={submitting} onClick={retrySubmit}>
                Повторить отправку
              </Button>
            </div>
          </div>
        </div>
      )}

      <TripParamsForm
        directions={directions}
        employees={employees}
        initialValues={buildInitialValues(directions, prefill, user)}
        onSubmit={handleSubmit}
        onSaveDraft={handleSaveDraft}
        disabled={submitting}
      />
    </div>
  )
}

export default RequestNewPage
