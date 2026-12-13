import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import Alert from '../../components/common/Alert/Alert.jsx'
import Button from '../../components/common/Button/Button.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { formatApiError } from '../../utils/apiErrors.js'
import { formatMoney, formatRequestId, formatVariantId } from '../../utils/format.js'

function ProgramSuccessPage() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const {
    getRequest,
    getVariant,
    getChosenVariantId,
    refreshRequest,
    loading,
    errorInfo,
    refresh,
    getOperation,
  } = useTrip()
  const refreshed = useRef(false)
  const [refreshError, setRefreshError] = useState(null)
  const requestOperation = getOperation(`request:${Number(id)}`)
  const refreshing = requestOperation.status === 'loading'

  useEffect(() => {
    if (!location.state?.justSaved || refreshed.current) return
    refreshed.current = true
    refreshRequest(id).catch((error) => setRefreshError(formatApiError(error)))
  }, [id, location.state?.justSaved, refreshRequest])

  const retryRefresh = () => {
    setRefreshError(null)
    refreshRequest(id).catch((error) => setRefreshError(formatApiError(error)))
  }

  const request = getRequest(id)
  const chosenVariantId = request ? getChosenVariantId(request.id) : null
  const variant = chosenVariantId ? getVariant(chosenVariantId) : null

  if (loading && !request) {
    return (
      <PageLoading title="Проверяем сохранение" description="Подтверждение читается из FastAPI." />
    )
  }

  if (!request || !variant) {
    if (errorInfo || refreshError) {
      return (
        <ErrorState
          error={refreshError ?? errorInfo}
          onRetry={() => {
            retryRefresh()
            refresh()
          }}
          retrying={refreshing || loading}
        />
      )
    }

    return (
      <EmptyState
        title="Заявка не найдена"
        description="Возможно, заявка была удалена или ссылка неверна."
        actions={
          <button type="button" className="btn btn--primary" onClick={() => navigate('/requests')}>
            К списку заявок
          </button>
        }
      />
    )
  }

  // Страница подтверждения доступна только сразу после сохранения.
  if (!location.state?.justSaved || request.status !== 'SELECTED') {
    return <Navigate to={`/requests/${request.id}/program`} replace />
  }

  const perPerson = variant.cost?.perPerson ?? 0
  const group = variant.cost?.group ?? perPerson * request.peopleCount

  return (
    <div className="content__inner">
      <div className="pagehead" style={{ marginBottom: 16 }}>
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link to="/requests">Заявки</Link>
          <Icon name="chevron-right" size="sm" />
          <Link to={`/requests/${request.id}`}>{formatRequestId(request.id)}</Link>
          <Icon name="chevron-right" size="sm" />
          <span>Готово</span>
        </nav>
        <h1 className="h1">Заявка сохранена</h1>
      </div>

      {refreshError && (
        <Alert tone="warning" title="Не удалось обновить данные после сохранения" style={{ marginBottom: 16 }}>
          {refreshError} Заявка сохранена — можно повторить чтение без перезапуска приложения.
          <div className="mt12">
            <Button size="sm" variant="secondary" loading={refreshing} onClick={retryRefresh}>
              Обновить данные
            </Button>
          </div>
        </Alert>
      )}

      <div className="cols cols--2">
        <div className="card card--pad" style={{ textAlign: 'center', padding: '38px 26px' }}>
          <div
            className="empty__ic"
            style={{
              background: 'var(--tm-ok-bg)',
              color: 'var(--tm-ok)',
              width: 72,
              height: 72,
              borderRadius: 24,
              margin: '0 auto',
            }}
          >
            <Icon name="check" size="lg" />
          </div>
          <h2 className="h1" style={{ fontSize: 22, margin: '6px 0' }}>
            Заявка {formatRequestId(request.id)} сохранена
          </h2>
          <p className="sub" style={{ maxWidth: 460, margin: '0 auto 18px' }}>
            Итоговый вариант зафиксирован, статус заявки обновлён. Подборка остаётся доступной для
            сравнения.
          </p>
          <div className="row" style={{ justifyContent: 'center', marginBottom: 18 }}>
            <span className="badge badge--ok">
              <span className="dot" />
              Вариант выбран
            </span>
            <span className="badge">
              {formatVariantId(variant.id)} · {formatMoney(perPerson)} / чел.
            </span>
            <span className="badge">{formatMoney(group)} на группу</span>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="btn"
              onClick={() => navigate(`/collections/${request.id}`)}
            >
              <Icon name="folder" size="sm" />К подборке
            </button>
            <button type="button" className="btn" onClick={() => navigate('/requests')}>
              К списку заявок
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => navigate(`/requests/${request.id}/history`)}
            >
              <Icon name="clock" size="sm" />
              История изменений
            </button>
          </div>
        </div>

        <div className="sticky-col" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 10 }}>
              Что зафиксировано
            </h2>
            <dl className="kv">
              <dt>Вариант</dt>
              <dd>
                {formatVariantId(variant.id)} «{variant.title}»
              </dd>
              <dt>Стоимость</dt>
              <dd>{formatMoney(perPerson)} / чел.</dd>
              <dt>На группу</dt>
              <dd>{formatMoney(group)}</dd>
              <dt>Статус</dt>
              <dd>Вариант выбран</dd>
              <dt>Событие</dt>
              <dd>«Выбран итоговый вариант {formatVariantId(variant.id)}»</dd>
            </dl>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Дальнейшие шаги
            </h2>
            <ol className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
              <li>Согласование с руководителем подразделения</li>
              <li>Подтверждение дат у инициатора</li>
              <li>Бронирование у поставщика</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProgramSuccessPage
