import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import ChooseVariantModal from '../../components/domain/ChooseVariantModal/ChooseVariantModal.jsx'
import CompareLimitModal from '../../components/domain/CompareLimitModal/CompareLimitModal.jsx'
import { buildItinerary } from '../../utils/apiAdapters.js'
import { formatApiError } from '../../utils/apiErrors.js'
import {
  formatDateRangeShort,
  formatDayMonth,
  formatDuration,
  formatMoney,
  formatRequestId,
  formatVariantId,
  plural,
} from '../../utils/format.js'

const COMPONENTS = [
  {
    icon: 'train',
    label: 'Трансфер',
    value: (variant) => variant.transfer?.title ?? '—',
  },
  {
    icon: 'hotel',
    label: 'Проживание',
    value: (variant) => variant.accommodation?.title ?? '—',
  },
  {
    icon: 'food',
    label: 'Питание',
    value: (variant) => variant.meal?.title ?? '—',
  },
  {
    icon: 'museum',
    label: 'Экскурсии',
    value: (variant) =>
      variant.excursions?.length
        ? variant.excursions.map((item) => item.title).join(', ')
        : '—',
  },
  {
    icon: 'evening',
    label: 'Вечерняя программа',
    value: (variant) => variant.eveningProgram?.title ?? '—',
  },
]

const TONES = new Set(['a', 'b', 'c', 'd'])

function formatPercent(value) {
  return String(value.toFixed(1)).replace('.', ',')
}

function VariantPage() {
  const { id, variantId } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const {
    getRequest,
    getVariant,
    getDirection,
    getSelectedIds,
    getSavedIds,
    getChosenVariantId,
    getApplication,
    toggleCompare,
    saveVariant,
    chooseVariant,
    maxCompare,
    loading,
    errorInfo,
    refresh,
  } = useTrip()
  const [chooseOpen, setChooseOpen] = useState(false)
  const [limitOpen, setLimitOpen] = useState(false)

  const request = getRequest(id)
  const variant = getVariant(variantId)

  if (loading && (!request || !variant)) {
    return (
      <PageLoading
        title="Загружаем вариант"
        description="Состав и стоимость получаем из FastAPI."
      />
    )
  }

  if (!request || !variant) {
    if (errorInfo) {
      return <ErrorState error={errorInfo} onRetry={refresh} retrying={loading} />
    }

    return (
      <EmptyState
        title="Вариант не найден"
        description="Возможно, вариант был удалён или ссылка неверна."
        actions={
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate(`/requests/${id}/variants`)}
          >
            К вариантам
          </button>
        }
      />
    )
  }

  const selectedIds = getSelectedIds(request.id)
  const inCompare = selectedIds.includes(variant.id)
  const savedIds = getSavedIds(request.id)
  const saved = savedIds.includes(variant.id)
  const chosenVariantId = getChosenVariantId(request.id)
  const isSelected = chosenVariantId === variant.id
  const application = getApplication(request.id)
  const canChoose = !application || Number(application.optionId) === variant.id
  const currentVariant = chosenVariantId ? getVariant(chosenVariantId) : null
  const destination = getDirection(request.destinationCityId)
  const origin = getDirection(request.originCityId)
  const perPerson = variant.cost?.perPerson ?? 0
  const group = variant.cost?.group ?? perPerson * request.peopleCount
  const hasBudget = request.budgetPerPerson !== null
  const delta = hasBudget ? perPerson - request.budgetPerPerson : 0
  const deltaPct = hasBudget && request.budgetPerPerson ? (delta / request.budgetPerPerson) * 100 : 0
  const itinerary = buildItinerary(request, variant)
  const tone = TONES.has(variant.mediaTone) ? variant.mediaTone : 'a'
  const dates = formatDateRangeShort(request.departureDate, request.returnDate)
  const duration = formatDuration(request.departureDate, request.returnDate)
  const originName = origin?.city ?? request.departureCityName ?? '—'
  const destinationName = destination?.city ?? request.destinationCityName ?? '—'
  const barBase = hasBudget && request.budgetPerPerson ? request.budgetPerPerson : perPerson
  const barWidth = barBase ? Math.min(100, Math.round((perPerson / barBase) * 100)) : 0

  const handleConfirmChoose = () => {
    const result = chooseVariant(request.id, variant.id)
    if (!result.ok) {
      setChooseOpen(false)
      toast(result.message, 'error')
      return
    }
    setChooseOpen(false)
    toast(`Вариант ${formatVariantId(variant.id)} выбран как итоговый`, 'success')
    navigate(`/requests/${request.id}/program`)
  }

  const handleChoose = () => {
    if (!canChoose) {
      toast(
        'В заявке уже зафиксирован другой вариант — замена через API не поддерживается',
        'error',
      )
      return
    }

    if (chosenVariantId && chosenVariantId !== variant.id) {
      setChooseOpen(true)
      return
    }

    if (isSelected) {
      navigate(`/requests/${request.id}/program`)
      return
    }

    handleConfirmChoose()
  }

  const handleRemoveFromCompare = () => {
    toggleCompare(request.id, variant.id)
    toast(`Вариант ${formatVariantId(variant.id)} убран из сравнения`)
  }

  const handleAddToCompare = () => {
    if (selectedIds.length >= maxCompare) {
      setLimitOpen(true)
      return false
    }

    toggleCompare(request.id, variant.id)
    toast(`Вариант добавлен в сравнение (${selectedIds.length + 1} из ${maxCompare})`)
    return true
  }

  const handleCompare = () => {
    if (inCompare) {
      handleRemoveFromCompare()
      return
    }

    handleAddToCompare()
  }

  const handleSave = async () => {
    if (saved) {
      toast(`Вариант ${formatVariantId(variant.id)} уже сохранён в заявку`)
      return
    }

    try {
      await saveVariant(request.id, variant.id)
      toast(`Вариант ${formatVariantId(variant.id)} сохранён в заявку`, 'success')
    } catch (saveError) {
      toast(formatApiError(saveError), 'error')
    }
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast('Ссылка на вариант скопирована')
    } catch {
      toast('Не удалось скопировать ссылку', 'error')
    }
  }

  return (
    <div className="content__inner">
      <div
        className="row--between pagehead"
        style={{ alignItems: 'flex-start', marginBottom: 16 }}
      >
        <div>
          <nav className="crumbs" aria-label="Хлебные крошки">
            <Link to="/requests">Заявки</Link>
            <Icon name="chevron-right" size="sm" />
            <Link to={`/requests/${request.id}`}>{formatRequestId(request.id)}</Link>
            <Icon name="chevron-right" size="sm" />
            <Link to={`/requests/${request.id}/variants`}>Варианты</Link>
            <Icon name="chevron-right" size="sm" />
            <span>{formatVariantId(variant.id)}</span>
          </nav>
          <h1 className="h1">Карточка варианта</h1>
          <div className="sub" style={{ marginTop: 6 }}>
            Заявка {formatRequestId(request.id)} · {originName} → {destinationName} · {dates} ·{' '}
            {request.peopleCount}{' '}
            {plural(request.peopleCount, ['человек', 'человека', 'человек'])}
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
          <button type="button" className="btn" onClick={handleCompare}>
            <Icon name="columns" size="sm" />
            В сравнение
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleChoose}
            disabled={!canChoose}
            title={canChoose ? undefined : 'Вариант уже зафиксирован в заявке'}
          >
            <Icon name="check" size="sm" />
            {isSelected ? 'Открыть программу' : 'Выбрать этот вариант'}
          </button>
        </div>
      </div>

      <div className="cols cols--2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className={`hero hero--${tone}`}>
            <span className="hero__badge">{formatVariantId(variant.id)}</span>
            <h2>{variant.title}</h2>
            <p>{variant.about}</p>
            <div className="hero__row">
              <div>
                <b>{formatMoney(perPerson)}</b>
                за человека
              </div>
              <div>
                <b>{formatMoney(group)}</b>
                на группу из {request.peopleCount}
              </div>
              <div>
                <b>{duration}</b>
                длительность
              </div>
              <div>
                <b>{variant.comfort ?? 'оптимальный'}</b>
                уровень комфорта
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card__head">
              <h2 className="h2">Состав поездки</h2>
              <span className="badge badge--ok">5 из 5 компонентов</span>
            </div>
            <div className="card__body">
              {COMPONENTS.map((component) => (
                <div
                  key={component.label}
                  className="row"
                  style={{
                    gap: 12,
                    padding: '9px 0',
                    borderBottom: '1px dashed var(--tm-border)',
                  }}
                >
                  <span
                    className="coll__ic"
                    style={{
                      width: 32,
                      height: 32,
                      flex: '0 0 32px',
                      borderRadius: 9,
                    }}
                  >
                    <Icon name={component.icon} size="sm" />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div className="muted">{component.label}</div>
                    <div style={{ fontSize: 13.5 }}>{component.value(variant)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card__head">
              <h2 className="h2">Программа по дням</h2>
              <span className="muted">{dates}</span>
            </div>
            <div className="card__body" style={{ paddingTop: 6 }}>
              {itinerary.map((day) => (
                <div key={day.dayIndex} className="day">
                  <div className="day__n">{day.dayIndex}</div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                      {formatDayMonth(day.date)}
                    </div>
                    <div className="muted" style={{ marginTop: 2 }}>
                      {day.text}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="sticky-col" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card card--pad">
            <div className="muted">Стоимость</div>
            <div
              style={{
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: '-.6px',
                margin: '2px 0',
              }}
            >
              {formatMoney(perPerson)}
            </div>
            <div className="muted">
              за человека · {formatMoney(group)} на группу
            </div>
            <div className="divider" style={{ margin: '12px 0' }} />
            <div className="cost">
              <span>Бюджет заявки</span>
              <b>
                {hasBudget
                  ? `${formatMoney(request.budgetPerPerson)} / чел.`
                  : 'не ограничен'}
              </b>
            </div>
            <div className="cost">
              <span>Отклонение</span>
              <b style={{ color: delta <= 0 ? 'var(--tm-ok)' : 'var(--tm-err)' }}>
                {hasBudget
                  ? `${delta > 0 ? '+' : ''}${formatMoney(delta)} (${delta > 0 ? '+' : ''}${formatPercent(deltaPct)} %)`
                  : '—'}
              </b>
            </div>
            <div className="bar">
              <div
                className={`bar__fill${delta > 0 ? ' bar__fill--over' : ''}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </div>

          <div
            className="card card--pad"
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleChoose}
              disabled={!canChoose}
              title={canChoose ? undefined : 'Вариант уже зафиксирован в заявке'}
            >
              <Icon name="check" size="sm" />
              {isSelected ? 'Открыть программу' : 'Выбрать этот вариант'}
            </button>
            <button type="button" className="btn" onClick={handleSave}>
              <Icon name={saved ? 'check' : 'bookmark'} size="sm" />
              {saved ? 'Уже сохранён в подборку' : 'Сохранить в подборку'}
            </button>
            <button type="button" className="btn" onClick={handleCompare}>
              <Icon name="columns" size="sm" />
              {inCompare ? 'Убрать из сравнения' : 'Добавить в сравнение'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={handleCopyLink}>
              Скопировать ссылку
            </button>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Условия
            </h2>
            <dl className="kv">
              <dt>Даты</dt>
              <dd>{dates}</dd>
              <dt>Группа</dt>
              <dd>
                {request.peopleCount}{' '}
                {plural(request.peopleCount, ['человек', 'человека', 'человек'])}
              </dd>
              <dt>Питание</dt>
              <dd>{variant.meal?.title ?? '—'}</dd>
              <dt>Отмена</dt>
              <dd>бесплатно за 72 часа</dd>
            </dl>
          </div>
        </div>
      </div>

      <ChooseVariantModal
        open={chooseOpen}
        currentVariant={currentVariant}
        nextVariant={variant}
        onClose={() => setChooseOpen(false)}
        onConfirm={handleConfirmChoose}
      />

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

export default VariantPage
