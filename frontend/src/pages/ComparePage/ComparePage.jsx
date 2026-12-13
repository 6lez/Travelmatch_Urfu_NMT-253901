import { Fragment, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import Icon from '../../components/common/Icon/Icon.jsx'
import ChooseVariantModal from '../../components/domain/ChooseVariantModal/ChooseVariantModal.jsx'
import { formatApiError } from '../../utils/apiErrors.js'
import {
  formatDuration,
  formatMoney,
  formatRequestId,
  formatVariantId,
} from '../../utils/format.js'

const STEPS = ['Параметры', 'Варианты', 'Сравнение', 'Итог и заявка']
const CURRENT_STEP = 3

function formatPercent(value) {
  return String(Number(value.toFixed(1))).replace('.', ',')
}

function ComparePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const {
    loading: globalLoading,
    getRequest,
    getVariant,
    getSelectedIds,
    getChosenVariantId,
    getApplication,
    toggleCompare,
    chooseVariant,
    loadComparison,
    errorInfo,
    refresh,
  } = useTrip()
  const [pendingId, setPendingId] = useState(null)
  const [comparisonState, setComparisonState] = useState({ key: null, data: null, error: null })
  const [retryCount, setRetryCount] = useState(0)

  const request = getRequest(id)
  const selectedIds = request ? getSelectedIds(request.id) : []
  const selectedKey = selectedIds.join(',')
  const needsComparison = Boolean(request) && !globalLoading && selectedIds.length >= 2
  const stateKey = `${request?.id ?? ''}:${selectedKey}:${retryCount}`
  const activeState =
    comparisonState.key === stateKey ? comparisonState : { data: null, error: null }
  const loading =
    (Boolean(request) && globalLoading) ||
    (needsComparison && !activeState.data && !activeState.error)
  const loadError = activeState.error
  const comparison = activeState.data

  useEffect(() => {
    if (!needsComparison || activeState.data || activeState.error) return

    let active = true
    loadComparison(request.id, selectedIds)
      .then((result) => {
        if (active) setComparisonState({ key: stateKey, data: result, error: null })
      })
      .catch((error) => {
        if (active) setComparisonState({ key: stateKey, data: null, error: formatApiError(error) })
      })

    return () => {
      active = false
    }
    // selectedKey вместо массива: он меняется только при реальном изменении выбора.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsComparison, activeState.data, activeState.error, stateKey, loadComparison])

  const variants = comparison?.options ?? []
  const budgetPerPerson = request?.budgetPerPerson ?? 0
  const hasBudget = Number(budgetPerPerson) > 0
  const peopleCount = request?.peopleCount ?? 0
  const duration = request ? formatDuration(request.departureDate, request.returnDate) : ''
  const chosenVariantId = request ? getChosenVariantId(request.id) : null
  const selectionLocked = Boolean(request && getApplication(request.id))
  const currentVariant = chosenVariantId ? getVariant(chosenVariantId) : null
  const pendingVariant = pendingId ? getVariant(pendingId) : null
  const bestPrice = variants.length
    ? Math.min(...variants.map((variant) => variant.cost?.perPerson ?? 0))
    : 0

  const confirmSelect = (variantId) => {
    const result = chooseVariant(request.id, variantId)
    if (!result.ok) {
      toast(result.message, 'error')
      return
    }
    toast(`Вариант ${formatVariantId(variantId)} выбран как итоговый`, 'success')
    navigate(`/requests/${request.id}/program`)
  }

  const handleSelect = (variantId) => {
    if (chosenVariantId && chosenVariantId !== variantId) {
      setPendingId(variantId)
      return
    }

    confirmSelect(variantId)
  }

  const handleRemove = (variantId) => {
    toggleCompare(request.id, variantId)
    toast(`Вариант ${formatVariantId(variantId)} убран из сравнения`)
  }

  const handleRetry = () => {
    setRetryCount((value) => value + 1)
  }

  const rows = [
    {
      label: 'Стоимость на человека',
      render: (variant) => (
        <span style={{ fontWeight: 700 }}>{formatMoney(variant.cost?.perPerson)}</span>
      ),
    },
    {
      label: `Стоимость на группу${peopleCount ? ` (${peopleCount} чел.)` : ''}`,
      render: (variant) =>
        formatMoney(variant.cost?.group ?? (variant.cost?.perPerson ?? 0) * peopleCount),
    },
    {
      label: 'Отклонение от бюджета',
      render: (variant) => {
        if (!hasBudget) return '—'
        const delta = (variant.cost?.perPerson ?? 0) - budgetPerPerson
        const percent = budgetPerPerson ? (delta / budgetPerPerson) * 100 : 0
        return (
          <span style={{ color: delta <= 0 ? 'var(--tm-ok)' : 'var(--tm-err)' }}>
            {delta > 0 ? '+' : ''}
            {formatMoney(delta)} ({delta > 0 ? '+' : ''}
            {formatPercent(percent)} %)
          </span>
        )
      },
    },
    { label: 'Трансфер', render: (variant) => variant.transfer?.title ?? '—' },
    { label: 'Проживание', render: (variant) => variant.accommodation?.title ?? '—' },
    { label: 'Питание', render: (variant) => variant.meal?.title ?? '—' },
    {
      label: 'Экскурсии',
      render: (variant) =>
        variant.excursions?.length
          ? variant.excursions.map((item) => item.title).join(', ')
          : '—',
    },
    {
      label: 'Вечерняя программа',
      render: (variant) => variant.eveningProgram?.title ?? '—',
    },
    { label: 'Длительность', render: () => duration || '—' },
    { label: 'Уровень комфорта', render: (variant) => variant.comfort ?? '—' },
  ]

  const steps = (
    <div className="steps">
      {STEPS.map((label, index) => {
        const number = index + 1
        const isDone = number < CURRENT_STEP
        const isCurrent = number === CURRENT_STEP
        return (
          <Fragment key={label}>
            <span className={`step${isDone ? ' is-done' : ''}${isCurrent ? ' is-current' : ''}`}>
              <span className="step__n">{isDone ? '✓' : number}</span>
              {label}
            </span>
            {index < STEPS.length - 1 && <span className="step__line" />}
          </Fragment>
        )
      })}
    </div>
  )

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

  const header = (
    <div className="row--between pagehead" style={{ alignItems: 'flex-start', marginBottom: 16 }}>
      <div>
        <nav className="crumbs" aria-label="Хлебные крошки">
          <Link to="/requests">Заявки</Link>
          <Icon name="chevron-right" size="sm" />
          <Link to={`/requests/${request.id}`}>{formatRequestId(request.id)}</Link>
          <Icon name="chevron-right" size="sm" />
          <Link to={`/requests/${request.id}/variants`}>Варианты</Link>
          <Icon name="chevron-right" size="sm" />
          <span>Сравнение</span>
        </nav>
        <h1 className="h1">Сравнение вариантов</h1>
        <div className="sub" style={{ marginTop: 6 }}>
          Однородные показатели по пяти компонентам и стоимости. В сравнении может быть от 2 до 3
          вариантов.
        </div>
      </div>
      <div className="row head-actions">
        <button
          type="button"
          className="btn"
          onClick={() => navigate(`/requests/${request.id}/variants`)}
        >
          <Icon name="chevron-left" size="sm" />
          К списку
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => navigate(`/requests/${request.id}/program`)}
        >
          Сформировать программу
          <Icon name="arrow-right" size="sm" />
        </button>
      </div>
    </div>
  )

  let content
  if (loading) {
    content = (
      <div className="card card--pad" style={{ textAlign: 'center' }}>
        <div className="loadbox">
          <div className="spinner" aria-hidden="true" />
          <div style={{ fontWeight: 600 }}>Собираем таблицу сравнения…</div>
          <div className="muted">Показатели вариантов загружаются из справочника предложений.</div>
        </div>
      </div>
    )
  } else if (loadError) {
    content = (
      <div className="card">
        <div className="empty">
          <div
            className="empty__ic"
            style={{ background: 'var(--tm-err-bg)', color: 'var(--tm-err)' }}
          >
            <Icon name="alert" />
          </div>
          <h3>Не удалось загрузить сравнение</h3>
          <p>{loadError}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn--primary" onClick={handleRetry}>
              <Icon name="refresh" size="sm" />
              Повторить
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => navigate(`/requests/${request.id}/variants`)}
            >
              К списку вариантов
            </button>
          </div>
        </div>
      </div>
    )
  } else if (variants.length < 2) {
    content = (
      <div className="card">
        <div className="empty">
          <div className="empty__ic">
            <Icon name="columns" />
          </div>
          <h3>Недостаточно вариантов для сравнения</h3>
          <p>Отметьте от двух до трёх вариантов в списке, чтобы открыть таблицу сравнения.</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate(`/requests/${request.id}/variants`)}
          >
            К списку вариантов
          </button>
        </div>
      </div>
    )
  } else {
    content = (
      <>
        <div className="card" style={{ overflow: 'hidden' }}>
          <table className="cmp">
            <thead>
              <tr>
                <th className="lbl">Показатель</th>
                {variants.map((variant) => {
                  const best = (variant.cost?.perPerson ?? 0) === bestPrice
                  return (
                    <th key={variant.id}>
                      <div className="row">
                        <span style={{ fontWeight: 700 }}>{formatVariantId(variant.id)}</span>
                        {best && (
                          <span className="best">
                            <Icon name="check" size="sm" />
                            Лучшая цена
                          </span>
                        )}
                        <button
                          type="button"
                          className="btn btn--sm btn--icon"
                          style={{ marginLeft: 'auto' }}
                          onClick={() => handleRemove(variant.id)}
                          aria-label={`Убрать ${formatVariantId(variant.id)} из сравнения`}
                        >
                          ×
                        </button>
                      </div>
                      <div className="muted" style={{ marginTop: 2 }}>
                        {variant.title}
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="lbl">{row.label}</td>
                  {variants.map((variant) => (
                    <td key={variant.id}>{row.render(variant)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="lbl">Действие</td>
                {variants.map((variant) => {
                  const best = (variant.cost?.perPerson ?? 0) === bestPrice
                  return (
                    <td key={variant.id}>
                      <button
                        type="button"
                        className={`btn btn--sm${best ? ' btn--primary' : ''}`}
                        onClick={() => handleSelect(variant.id)}
                        disabled={selectionLocked && chosenVariantId !== variant.id}
                        title={
                          selectionLocked && chosenVariantId !== variant.id
                            ? 'Вариант уже зафиксирован в заявке'
                            : undefined
                        }
                      >
                        Выбрать вариант
                      </button>
                    </td>
                  )
                })}
              </tr>
            </tbody>
          </table>
        </div>
        <div className="row--between mt12">
          <span className="muted">
            Выбор варианта фиксируется в заявке и попадает в историю изменений
          </span>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => navigate(`/requests/${request.id}/variants`)}
          >
            <Icon name="plus" size="sm" />
            Добавить ещё вариант
          </button>
        </div>
      </>
    )
  }

  return (
    <div className="content__inner">
      {header}
      {steps}
      <div className="gap16" />
      {content}

      <ChooseVariantModal
        open={Boolean(pendingVariant)}
        currentVariant={currentVariant}
        nextVariant={pendingVariant}
        onClose={() => setPendingId(null)}
        onConfirm={() => {
          const variantId = pendingId
          setPendingId(null)
          confirmSelect(variantId)
        }}
      />
    </div>
  )
}

export default ComparePage
