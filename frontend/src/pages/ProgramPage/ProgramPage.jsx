import { Fragment, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useTrip } from '../../context/useTrip.js'
import { useToast } from '../../context/useToast.js'
import Alert from '../../components/common/Alert/Alert.jsx'
import Button from '../../components/common/Button/Button.jsx'
import DescriptionList from '../../components/common/DescriptionList/DescriptionList.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import Modal from '../../components/common/Modal/Modal.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { buildItinerary } from '../../utils/apiAdapters.js'
import { formatApiError } from '../../utils/apiErrors.js'
import { canConfirmApplication } from '../../utils/roles.js'
import {
  formatDateRangeShort,
  formatDayMonth,
  formatDuration,
  formatMoney,
  formatRequestId,
  formatVariantId,
  plural,
} from '../../utils/format.js'

const STEPS = ['Параметры', 'Варианты', 'Сравнение', 'Итог и заявка']
const CURRENT_STEP = 4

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

function ProgramPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const {
    getRequest,
    getVariant,
    getChosenVariantId,
    getApplication,
    saveApplication,
    confirmApplication,
    getOperation,
    loading,
    errorInfo,
    refresh,
  } = useTrip()
  const [saveOpen, setSaveOpen] = useState(false)

  const request = getRequest(id)
  const chosenVariantId = request ? getChosenVariantId(request.id) : null
  const variant = chosenVariantId ? getVariant(chosenVariantId) : null
  const saveOperation = getOperation(`application:${Number(id)}`)
  const saving = saveOperation.status === 'loading'

  if (loading && !request) {
    return (
      <PageLoading
        title="Загружаем программу"
        description="Заявка и вариант получаются из FastAPI."
      />
    )
  }

  if (!request || !variant) {
    if (errorInfo) {
      return <ErrorState error={errorInfo} onRetry={refresh} retrying={loading} />
    }

    return (
      <EmptyState
        title="Итоговый вариант не выбран"
        description="Выберите вариант в списке или в таблице сравнения, чтобы увидеть итоговую программу."
        actions={
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate(`/requests/${id}/variants`)}
          >
            К списку вариантов
          </button>
        }
      />
    )
  }

  const itinerary = buildItinerary(request, variant)
  const perPerson = variant.cost?.perPerson ?? 0
  const group = variant.cost?.group ?? perPerson * request.peopleCount
  const hasBudget = request.budgetPerPerson !== null
  const delta = hasBudget ? perPerson - request.budgetPerPerson : 0
  const application = getApplication(request.id)
  const alreadySaved = Boolean(application)
  const canConfirm = canConfirmApplication(user)
  const statusOperation = getOperation(`application-status:${Number(request.id)}`)
  const statusBusy = statusOperation.status === 'loading'
  const applicationStatus = application?.status ?? null
  const statusBadge = {
    created: { tone: 'warn', label: 'Ожидает согласования' },
    confirmed: { tone: 'ok', label: 'Согласовано' },
    cancelled: { tone: 'err', label: 'Отклонено' },
  }[applicationStatus] ?? { tone: 'info', label: 'Подбор вариантов' }
  const statusHint =
    applicationStatus === 'confirmed'
      ? 'Заявка подтверждена руководителем или тревел-менеджером.'
      : applicationStatus === 'cancelled'
        ? 'Заявка отклонена. Вернитесь к вариантам и сохраните другое предложение.'
        : applicationStatus === 'created'
          ? canConfirm
            ? 'Вариант сохранён. Нажмите «Дать добро», чтобы согласовать заявку.'
            : 'Вариант сохранён и ожидает подтверждения руководителя подразделения или тревел-менеджера.'
          : 'После сохранения заявка получит статус «Вариант выбран», а событие попадёт в историю.'
  const variantMismatch = Boolean(
    application && Number(application.optionId) !== Number(variant.id),
  )
  const dates = formatDateRangeShort(request.departureDate, request.returnDate)
  const duration = formatDuration(request.departureDate, request.returnDate)
  const barBase = hasBudget && request.budgetPerPerson ? request.budgetPerPerson : perPerson
  const barWidth = barBase ? Math.min(100, Math.round((perPerson / barBase) * 100)) : 0

  const budgetHint = !hasBudget
    ? 'Бюджет не ограничен — лимит на человека не задан'
    : delta > 0
      ? 'Стоимость выше корпоративного лимита: обоснование сохранится в заявке'
      : `Укладывается в бюджет подразделения с запасом ${formatMoney(-delta)} на человека.`

  const confirmSave = async () => {
    try {
      await saveApplication(request.id, variant.id)
      setSaveOpen(false)
      toast(`Заявка ${formatRequestId(request.id)} сохранена`, 'success')
      navigate(`/requests/${request.id}/program/success`, { state: { justSaved: true } })
    } catch (applicationError) {
      toast(formatApiError(applicationError), 'error')
    }
  }

  const handleConfirm = async () => {
    try {
      await confirmApplication(request.id)
      toast(`Заявка ${formatRequestId(request.id)} согласована`, 'success')
    } catch (confirmError) {
      toast(formatApiError(confirmError), 'error')
    }
  }

  const handlePrint = () => {
    toast('Программа отправлена на печать')
    window.print()
  }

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

  return (
    <div className="content__inner">
      <div className="row--between pagehead" style={{ alignItems: 'flex-start', marginBottom: 16 }}>
        <div>
          <nav className="crumbs" aria-label="Хлебные крошки">
            <Link to="/requests">Заявки</Link>
            <Icon name="chevron-right" size="sm" />
            <Link to={`/requests/${request.id}`}>{formatRequestId(request.id)}</Link>
            <Icon name="chevron-right" size="sm" />
            <span>Программа</span>
          </nav>
          <h1 className="h1">Итоговая программа поездки</h1>
          <div className="sub" style={{ marginTop: 6 }}>
            Выбранный вариант и стоимость, которые будут записаны в заявку{' '}
            {formatRequestId(request.id)}.
          </div>
        </div>
        <div className="row head-actions">
          <button
            type="button"
            className="btn"
            onClick={() => navigate(`/requests/${request.id}/variants`)}
            disabled={alreadySaved}
            title={alreadySaved ? 'Заявка уже сохранена — выбор зафиксирован' : undefined}
          >
            <Icon name="edit" size="sm" />
            Изменить выбор
          </button>
          <button type="button" className="btn" onClick={handlePrint}>
            <Icon name="printer" size="sm" />
            Печать
          </button>
        </div>
      </div>

      {steps}

      {variantMismatch && (
        <div className="alert alert--err mt12">
          <Icon name="alert" size="sm" />
          <div>
            <b>Выбранный вариант отличается от сохранённого.</b> В заявке уже зафиксирован другой
            вариант — вернитесь к сравнению и откройте сохранённый вариант.
          </div>
        </div>
      )}

      <div className="cols cols--2" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card__head">
              <h2 className="h2">{variant.title}</h2>
              <span className="badge badge--brand">{formatVariantId(variant.id)}</span>
              <span className="badge badge--ok" style={{ marginLeft: 'auto' }}>
                <Icon name="check" size="sm" />
                Итоговый вариант
              </span>
            </div>
            <div className="card__body" style={{ paddingTop: 14 }}>
              <div className="chips" style={{ marginBottom: 14 }}>
                <span className="chip">
                  <Icon name="calendar" size="sm" />
                  {dates} · {duration}
                </span>
                <span className="chip">
                  <Icon name="users" size="sm" />
                  {request.peopleCount}{' '}
                  {plural(request.peopleCount, ['человек', 'человека', 'человек'])}
                </span>
                <span className="chip">
                  <Icon name="train" size="sm" />
                  {variant.transfer?.title ?? '—'}
                </span>
              </div>
              <h3 className="h3" style={{ margin: '4px 0 2px' }}>
                Программа по дням
              </h3>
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
              <div className="divider" />
              <h3 className="h3" style={{ margin: '0 0 8px' }}>
                Что входит в стоимость
              </h3>
              <dl className="kv">
                {COMPONENTS.map((component) => (
                  <Fragment key={component.label}>
                    <dt>{component.label}</dt>
                    <dd>{component.value(variant)}</dd>
                  </Fragment>
                ))}
              </dl>
            </div>
          </div>
        </div>

        <div className="sticky-col" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 10 }}>
              Стоимость и бюджет
            </h2>
            <div className="cost">
              <span>На человека</span>
              <b>{formatMoney(perPerson)}</b>
            </div>
            <div className="cost">
              <span>На группу, {request.peopleCount} чел.</span>
              <b>{formatMoney(group)}</b>
            </div>
            <div className="cost">
              <span>Бюджет заявки</span>
              <b>
                {hasBudget ? `${formatMoney(request.budgetPerPerson)} / чел.` : 'не ограничен'}
              </b>
            </div>
            <div className="cost">
              <span>Отклонение</span>
              <b style={{ color: delta <= 0 ? 'var(--tm-ok)' : 'var(--tm-err)' }}>
                {hasBudget ? `${delta > 0 ? '+' : ''}${formatMoney(delta)}` : '—'}
              </b>
            </div>
            <div className="bar">
              <div
                className={`bar__fill${delta > 0 ? ' bar__fill--over' : ''}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
            <div className="gap12" />
            <div className="alert alert--info" style={{ fontSize: 12 }}>
              <Icon name="info" size="sm" />
              <div>{budgetHint}</div>
            </div>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 10 }}>
              Статус заявки
            </h2>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className={`badge badge--${statusBadge.tone}`}>
                <span className="dot" />
                {statusBadge.label}
              </span>
              {applicationStatus === 'created' && (
                <>
                  <Icon name="arrow-right" size="sm" />
                  <span className="badge">
                    <span className="dot" />
                    Согласование
                  </span>
                </>
              )}
            </div>
            <p className="muted" style={{ margin: '10px 0 0' }}>
              {statusHint}
            </p>
            <div className="gap12" />
            {applicationStatus === 'created' && canConfirm ? (
              <button
                type="button"
                className="btn btn--primary"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={handleConfirm}
                disabled={statusBusy}
              >
                <Icon name="check" size="sm" />
                {statusBusy ? 'Согласовываем…' : 'Дать добро'}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => setSaveOpen(true)}
                disabled={variantMismatch || saving || alreadySaved}
              >
                <Icon name="check" size="sm" />
                {saving ? 'Сохраняем…' : alreadySaved ? 'Заявка сохранена' : 'Сохранить заявку'}
              </button>
            )}
            <button
              type="button"
              className="btn"
              style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
              onClick={() => navigate(`/collections/${request.id}`)}
            >
              Вернуться в подборку
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Сохранить заявку с итоговым вариантом?"
        subtitle="Статус изменится на «Вариант выбран»"
        icon="bookmark"
        tone="primary"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSaveOpen(false)} disabled={saving}>
              Отмена
            </Button>
            <Button icon="bookmark" onClick={confirmSave} loading={saving} disabled={saving}>
              {saving ? 'Сохраняем…' : 'Сохранить заявку'}
            </Button>
          </>
        }
      >
        <DescriptionList
          rows
          items={[
            {
              term: 'Итоговый вариант',
              value: `${formatVariantId(variant.id)} «${variant.title}»`,
            },
            { term: 'Стоимость на человека', value: formatMoney(perPerson) },
            {
              term: 'Стоимость на группу',
              value: `${formatMoney(group)} · ${request.peopleCount} ${plural(request.peopleCount, ['человек', 'человека', 'человек'])}`,
            },
          ]}
        />
        {saveOperation.status === 'error' && (
          <Alert tone="error" title="Не удалось сохранить заявку" className="mt12">
            {formatApiError(saveOperation.error)}
            <div className="mt12">
              <Button size="sm" variant="secondary" loading={saving} onClick={confirmSave}>
                Повторить сохранение
              </Button>
            </div>
            <p className="muted mt12">
              Повтор безопасен: сервер проверит текущее состояние заявки.
            </p>
          </Alert>
        )}
        <Alert tone="warning" className="mt12">
          Заявка сохраняется через API: вариант фиксируется в базе данных, после перезагрузки
          страницы выбранный вариант останется доступен.
        </Alert>
      </Modal>
    </div>
  )
}

export default ProgramPage
