import Field from '../Field/Field.jsx'
import Icon from '../Icon/Icon.jsx'
import styles from '../Field/Field.module.css'

function SelectField({
  id,
  name,
  label,
  value,
  onChange,
  options = [],
  required = false,
  error = '',
  hint,
  icon,
  className = '',
  ...rest
}) {
  const fieldId = id ?? name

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
        {icon && <Icon name={icon} size="sm" />}
        <select
          id={fieldId}
          className={`${styles.control} ${styles.select}${icon ? ` ${styles.withIcon}` : ''}`}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error && fieldId ? `${fieldId}-error` : undefined}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </Field>
  )
}

export default SelectField
