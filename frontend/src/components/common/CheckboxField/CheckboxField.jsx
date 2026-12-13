import styles from '../Field/Field.module.css'

function CheckboxField({ name, label, checked, onChange, ...rest }) {
  return (
    <label className={styles.check}>
      <input
        className={styles.checkInput}
        type="checkbox"
        name={name}
        checked={checked}
        onChange={onChange}
        {...rest}
      />
      <span>{label}</span>
    </label>
  )
}

export default CheckboxField
