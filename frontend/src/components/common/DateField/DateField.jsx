import { useRef } from 'react'
import Field from '../Field/Field.jsx'
import Icon from '../Icon/Icon.jsx'
import styles from '../Field/Field.module.css'

function DateField({
  id,
  name,
  label,
  value,
  onChange,
  required = false,
  error = '',
  hint,
  onCalendarClick,
  className = '',
  ...rest
}) {
  const fieldId = id ?? name
  const inputRef = useRef(null)

  const openPicker = () => {
    const input = inputRef.current
    if (input?.showPicker) {
      try {
        input.showPicker()
      } catch {
        // showPicker недоступен без пользовательского жеста — остаётся ручной ввод.
      }
    }
    onCalendarClick?.()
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
      <div className={styles.wrap}>
        <Icon name="calendar" size="sm" />
        <input
          id={fieldId}
          ref={inputRef}
          className={`${styles.control} ${styles.withIcon} ${styles.date}`}
          type="date"
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error && fieldId ? `${fieldId}-error` : undefined}
          {...rest}
        />
        <button
          type="button"
          className={styles.calendarButton}
          onClick={openPicker}
          title="Открыть календарь"
          aria-label="Открыть календарь"
        >
          <Icon name="calendar" size="sm" />
        </button>
      </div>
    </Field>
  )
}

export default DateField
