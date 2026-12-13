import Field from '../Field/Field.jsx'
import Icon from '../Icon/Icon.jsx'
import styles from '../Field/Field.module.css'

function NumberField({
  id,
  name,
  label,
  value,
  onChange,
  min = 1,
  max,
  step = 1,
  unit = '',
  error = '',
  hint,
  icon,
  required = false,
  stepper = false,
  disabled = false,
  className = '',
}) {
  const fieldId = id ?? name
  const numericValue = Number(value)

  const emit = (next) => {
    const lower = min ?? Number.NEGATIVE_INFINITY
    const upper = max ?? Number.POSITIVE_INFINITY
    const clamped = Math.min(upper, Math.max(lower, next))
    onChange?.({ target: { name, value: String(clamped), type: 'number', checked: false } })
  }

  return (
    <Field
      id={fieldId}
      label={label}
      required={required}
      hint={hint}
      error={error}
      className={className}
    >
      {stepper ? (
        <div className={styles.stepper}>
          <button
            type="button"
            className={styles.stepperButton}
            onClick={() => emit(numericValue - step)}
            disabled={disabled}
            aria-label="Уменьшить"
          >
            <Icon name="minus" size="sm" />
          </button>
          <input
            id={fieldId}
            className={styles.stepperInput}
            type="number"
            name={name}
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={onChange}
            required={required}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error && fieldId ? `${fieldId}-error` : undefined}
          />
          <button
            type="button"
            className={styles.stepperButton}
            onClick={() => emit(numericValue + step)}
            disabled={disabled}
            aria-label="Увеличить"
          >
            <Icon name="plus" size="sm" />
          </button>
        </div>
      ) : (
        <div className={styles.wrap}>
          {icon && <Icon name={icon} size="sm" />}
          <input
            id={fieldId}
            className={`${styles.control}${icon ? ` ${styles.withIcon}` : ''}${unit ? ` ${styles.withSuffix}` : ''}`}
            type="number"
            name={name}
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={onChange}
            required={required}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error && fieldId ? `${fieldId}-error` : undefined}
          />
          {unit && <span className={styles.suffix}>{unit}</span>}
        </div>
      )}
    </Field>
  )
}

export default NumberField
