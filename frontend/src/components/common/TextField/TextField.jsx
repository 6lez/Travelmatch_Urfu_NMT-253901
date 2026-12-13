import Field from '../Field/Field.jsx'
import Icon from '../Icon/Icon.jsx'
import styles from '../Field/Field.module.css'

function TextField({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  required = false,
  error = '',
  hint,
  icon,
  type = 'text',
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
        <input
          id={fieldId}
          className={`${styles.control}${icon ? ` ${styles.withIcon}` : ''}`}
          type={type}
          name={name}
          value={value}
          placeholder={placeholder}
          onChange={onChange}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error && fieldId ? `${fieldId}-error` : undefined}
          {...rest}
        />
      </div>
    </Field>
  )
}

export default TextField
