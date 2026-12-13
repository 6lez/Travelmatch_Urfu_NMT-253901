import { useRef, useState } from 'react'
import Icon from '../../common/Icon/Icon.jsx'
import { useAuth } from '../../../context/useAuth.js'
import { useToast } from '../../../context/useToast.js'
import { CURRENT_EMPLOYEE_ID } from '../../../data/dictionaries.js'
import { formatDuration, formatMoney, plural } from '../../../utils/format.js'
import { canChooseInitiator } from '../../../utils/roles.js'
import { todayIsoDate, validateTripParams } from '../../../utils/validation.js'
import styles from './TripParamsForm.module.css'

const DEFAULT_VALUES = {
  initiatorId: CURRENT_EMPLOYEE_ID,
  originCityId: '',
  destinationCityId: '',
  departureDate: '',
  returnDate: '',
  peopleCount: 12,
  budgetPerPerson: 52000,
  allowOverBudget: true,
  travelStyle: 'mixed',
}

const COMPONENTS = [
  { icon: 'train', label: 'Трансфер' },
  { icon: 'hotel', label: 'Проживание' },
  { icon: 'food', label: 'Питание' },
  { icon: 'museum', label: 'Экскурсии' },
  { icon: 'evening', label: 'Вечерняя программа' },
]

const PREFERENCES = [
  { key: 'transfer', icon: 'train', label: 'Трансфер' },
  { key: 'stay', icon: 'hotel', label: 'Проживание' },
  { key: 'meals', icon: 'food', label: 'Питание' },
  { key: 'tours', icon: 'museum', label: 'Экскурсии' },
  { key: 'evening', icon: 'evening', label: 'Вечерняя программа' },
]

const DEFAULT_PREFERENCES = {
  transfer: true,
  stay: true,
  meals: true,
  tours: true,
  evening: false,
}

const NEXT_STEPS = [
  'Проверим параметры и даты поездки',
  'Подберём варианты из справочника предложений',
  'Сравним стоимость и состав — сохраним лучший',
]

function TripParamsForm({
  id = 'trip-params-form',
  initialValues,
  directions = [],
  employees = [],
  onSubmit,
  onSaveDraft,
  disabled = false,
}) {
  const { toast } = useToast()
  const { user } = useAuth()
  const formRef = useRef(null)
  const canChoose = canChooseInitiator(user)
  const selfId = Number(user?.id) || CURRENT_EMPLOYEE_ID
  const selfName =
    [user?.surname, user?.name, user?.patronymic].filter(Boolean).join(' ') ||
    user?.email ||
    'Текущий пользователь'
  const [values, setValues] = useState(() => {
    const next = { ...DEFAULT_VALUES, ...initialValues }
    // Сотрудник не может оформить заявку на другого человека.
    if (!canChoose) next.initiatorId = selfId
    return next
  })
  const [errors, setErrors] = useState({})
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES)

  const todayIso = todayIsoDate()

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target
    setValues((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
    setErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  const setNumber = (name, next) => {
    setValues((prev) => ({ ...prev, [name]: String(next) }))
    setErrors((prev) => {
      if (!prev[name]) return prev
      const nextErrors = { ...prev }
      delete nextErrors[name]
      return nextErrors
    })
  }

  const handleSwap = () => {
    setValues((prev) => ({
      ...prev,
      originCityId: prev.destinationCityId,
      destinationCityId: prev.originCityId,
    }))
    setErrors((prev) => {
      if (!prev.originCityId && !prev.destinationCityId) return prev
      const next = { ...prev }
      delete next.originCityId
      delete next.destinationCityId
      return next
    })
  }

  const togglePreference = (key) => {
    setPreferences((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const directionOptions = directions.map((direction) => ({
    value: direction.id,
    label: direction.city,
  }))

  // Себя показываем всегда: у сотрудника это единственный доступный вариант.
  const employeeOptions = (() => {
    const options = new Map()
    options.set(selfId, { id: selfId, fullName: selfName, department: user?.department || '' })
    if (canChoose) {
      employees.forEach((employee) => {
        const employeeId = Number(employee.id)
        if (!options.has(employeeId)) options.set(employeeId, employee)
      })
    }
    return [...options.values()].map((employee) => ({
      value: employee.id,
      label: `${employee.fullName}${employee.department ? ` · ${employee.department}` : ''}`,
    }))
  })()

  const groupBudget = Number(values.budgetPerPerson) * Number(values.peopleCount)
  const peopleLabel = plural(Number(values.peopleCount), ['человек', 'человека', 'человек'])
  const duration =
    values.departureDate && values.returnDate
      ? formatDuration(values.departureDate, values.returnDate)
      : '—'

  const validate = () => validateTripParams(values, todayIso)

  const handleSubmit = (event) => {
    event.preventDefault()
    if (disabled) return

    const nextErrors = validate()
    const errorKeys = Object.keys(nextErrors)

    if (errorKeys.length) {
      setErrors(nextErrors)
      const firstField = formRef.current?.querySelector(`[name="${errorKeys[0]}"]`)
      firstField?.focus()
      toast(
        `Проверьте ${errorKeys.length} ${plural(errorKeys.length, ['поле', 'поля', 'полей'])} — заявка не отправлена`,
        'error',
      )
      return
    }

    setErrors({})
    const action = event.nativeEvent.submitter?.value

    if (action === 'draft') {
      onSaveDraft?.(values)
      return
    }

    onSubmit?.(values)
  }

  const errorCount = Object.keys(errors).length
  const invalid = (name) => (errors[name] ? ' is-invalid' : '')

  return (
    <form id={id} ref={formRef} className={styles.form} onSubmit={handleSubmit} noValidate>
      {errorCount > 0 && (
        <div className="alert alert--err" style={{ marginBottom: 16 }}>
          <Icon name="alert" />
          <div>
            <b>
              Проверьте {errorCount} {plural(errorCount, ['поле', 'поля', 'полей'])} — заявка не
              отправлена.
            </b>
            <br />
            Выделенные поля заполнены неверно — исправьте их и отправьте форму снова.
          </div>
        </div>
      )}

      <div className="cols cols--form">
        <div className="card">
          <div className="card__head">
            <h2 className="h2">Данные поездки</h2>
            <span className="badge badge--info" style={{ marginLeft: 'auto' }}>
              Шаг 1 из 4
            </span>
          </div>

          <div className="card__body">
            <label className="field">
              <span className="field__label">Сотрудник-инициатор</span>
              {canChoose ? (
                <select
                  className={`input${invalid('initiatorId')}`}
                  name="initiatorId"
                  value={values.initiatorId}
                  onChange={handleChange}
                  disabled={disabled}
                >
                  {employeeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  className="input"
                  name="initiatorId"
                  value={selfName}
                  readOnly
                  aria-readonly="true"
                />
              )}
              <span className="field__hint">
                {canChoose
                  ? 'Тревел-менеджер может оформить заявку на любого сотрудника'
                  : 'Сотрудник может оформить заявку только на себя'}
              </span>
              {errors.initiatorId && <span className="field__err">{errors.initiatorId}</span>}
            </label>

            <div className={styles.dirRow}>
              <label className={`field${errors.originCityId ? ' has-error' : ''}`}>
                <span className="field__label">
                  Пункт отправления <b>*</b>
                </span>
                <select
                  className={`input${invalid('originCityId')}`}
                  name="originCityId"
                  value={values.originCityId}
                  onChange={handleChange}
                  disabled={disabled}
                >
                  {directionOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {errors.originCityId && <span className="field__err">{errors.originCityId}</span>}
              </label>

              <button
                type="button"
                className={`btn btn--icon ${styles.swap}`}
                onClick={handleSwap}
                title="Поменять местами"
                aria-label="Поменять пункты местами"
                disabled={disabled}
              >
                <Icon name="swap" size="sm" />
              </button>

              <label className={`field${errors.destinationCityId ? ' has-error' : ''}`}>
                <span className="field__label">
                  Направление <b>*</b>
                </span>
                <select
                  className={`input${invalid('destinationCityId')}`}
                  name="destinationCityId"
                  value={values.destinationCityId}
                  onChange={handleChange}
                  disabled={disabled}
                >
                  {directionOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {errors.destinationCityId && (
                  <span className="field__err">{errors.destinationCityId}</span>
                )}
              </label>
            </div>

            <div className={styles.row2}>
              <label className="field">
                <span className="field__label">
                  Дата отправления <b>*</b>
                </span>
                <input
                  className={`input${invalid('departureDate')}`}
                  type="date"
                  name="departureDate"
                  value={values.departureDate}
                  min={todayIso}
                  onChange={handleChange}
                  disabled={disabled}
                />
                {errors.departureDate && <span className="field__err">{errors.departureDate}</span>}
              </label>
              <label className="field">
                <span className="field__label">
                  Дата возвращения <b>*</b>
                </span>
                <input
                  className={`input${invalid('returnDate')}`}
                  type="date"
                  name="returnDate"
                  value={values.returnDate}
                  min={values.departureDate || todayIso}
                  onChange={handleChange}
                  disabled={disabled}
                />
                {errors.returnDate && <span className="field__err">{errors.returnDate}</span>}
              </label>
            </div>

            <div className={styles.row2}>
              <div className="field">
                <span className="field__label">
                  Путешественников, чел. <b>*</b>
                </span>
                <div className={`stepper${errors.peopleCount ? ' is-invalid' : ''}`}>
                  <button
                    type="button"
                    onClick={() => setNumber('peopleCount', Number(values.peopleCount) - 1)}
                    disabled={disabled}
                    aria-label="Уменьшить"
                  >
                    −
                  </button>
                  <span className="stepper__sep" />
                  <input
                    name="peopleCount"
                    type="number"
                    min={1}
                    max={100}
                    value={values.peopleCount}
                    onChange={handleChange}
                    disabled={disabled}
                    aria-label="Путешественников, человек"
                  />
                  <span className="stepper__sep" />
                  <button
                    type="button"
                    onClick={() => setNumber('peopleCount', Number(values.peopleCount) + 1)}
                    disabled={disabled}
                    aria-label="Увеличить"
                  >
                    +
                  </button>
                </div>
                {errors.peopleCount && <span className="field__err">{errors.peopleCount}</span>}
              </div>

              <label className="field">
                <span className="field__label">Бюджет на человека, ₽</span>
                <input
                  className={`input${invalid('budgetPerPerson')}`}
                  type="number"
                  name="budgetPerPerson"
                  min={1}
                  value={values.budgetPerPerson}
                  onChange={handleChange}
                  disabled={disabled}
                />
                <span className="field__hint">
                  На группу: <b>{formatMoney(groupBudget)}</b>
                </span>
                {errors.budgetPerPerson && (
                  <span className="field__err">{errors.budgetPerPerson}</span>
                )}
              </label>
            </div>

            <div className="field">
              <span className="field__label">Предпочтения по составу поездки</span>
              <div className="chips">
                {PREFERENCES.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`chip${preferences[item.key] ? ' chip--on' : ''}`}
                    onClick={() => togglePreference(item.key)}
                    aria-pressed={preferences[item.key]}
                    disabled={disabled}
                  >
                    <Icon name={item.icon} size="sm" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divider" />

            <label className="checkline">
              <input
                type="checkbox"
                name="allowOverBudget"
                checked={values.allowOverBudget}
                onChange={handleChange}
                disabled={disabled}
              />
              <span>
                Показывать варианты дороже бюджета — с пометкой превышения. Если снять, такие
                варианты будут скрыты из подбора.
              </span>
            </label>

            <div className="row" style={{ marginTop: 18, justifyContent: 'flex-end' }}>
              <button type="submit" className="btn" value="draft" disabled={disabled}>
                Сохранить как черновик
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                value="search"
                disabled={disabled}
              >
                Найти варианты <Icon name="arrow-right" size="sm" />
              </button>
            </div>
          </div>
        </div>

        <div className={styles.side}>
          <div className="card card--pad">
            <div className="muted">Бюджет на группу</div>
            <div
              style={{
                marginTop: 2,
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: '-0.6px',
              }}
            >
              {formatMoney(groupBudget)}
            </div>
            <div className="muted">
              {formatMoney(values.budgetPerPerson)} × {values.peopleCount} {peopleLabel}
            </div>
            <div className="divider" style={{ margin: '12px 0' }} />
            <div className="cost">
              <span>Длительность</span>
              <b>{duration}</b>
            </div>
            <div className="cost">
              <span>Средний чек на человека</span>
              <b>{formatMoney(values.budgetPerPerson)}</b>
            </div>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 10 }}>
              Как формируются варианты
            </h2>
            {COMPONENTS.map((item) => (
              <div
                key={item.label}
                className="row"
                style={{ gap: 8, padding: '5px 0', color: 'var(--tm-text-2)', fontSize: 12.5 }}
              >
                <Icon name={item.icon} size="sm" />
                {item.label}
              </div>
            ))}
            <div className="alert alert--info" style={{ marginTop: 10, fontSize: 12 }}>
              <Icon name="info" />
              <div>
                Стоимость складывается из пяти компонентов; варианты вне дат поездки в подбор не
                попадают.
              </div>
            </div>
          </div>

          <div className="card card--pad">
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Что произойдёт дальше
            </h2>
            <ol className="muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
              {NEXT_STEPS.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </form>
  )
}

export default TripParamsForm
