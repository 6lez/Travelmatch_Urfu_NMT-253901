import { STATUS } from '../../../data/dictionaries.js'
import Button from '../../common/Button/Button.jsx'
import SelectField from '../../common/SelectField/SelectField.jsx'
import TextField from '../../common/TextField/TextField.jsx'
import styles from './RequestFilters.module.css'

const STATUS_OPTIONS = [
  { value: '', label: 'Все статусы' },
  ...Object.entries(STATUS).map(([value, label]) => ({ value, label })),
]

function RequestFilters({ value, onChange, directions = [], onReset }) {
  const directionOptions = [
    { value: '', label: 'Любое направление' },
    ...directions.map((direction) => ({ value: direction.id, label: direction.city })),
  ]

  const handleChange = (event) => {
    const { name, value: fieldValue } = event.target
    onChange?.({ ...value, [name]: fieldValue })
  }

  return (
    <div className={styles.filters}>
      <TextField
        name="search"
        label="Поиск по сотруднику"
        value={value.search}
        onChange={handleChange}
        placeholder="Фамилия или имя"
        icon="search"
      />
      <SelectField
        name="status"
        label="Статус заявки"
        value={value.status}
        onChange={handleChange}
        options={STATUS_OPTIONS}
      />
      <SelectField
        name="destinationCityId"
        label="Направление"
        value={value.destinationCityId}
        onChange={handleChange}
        options={directionOptions}
      />
      <div className={styles.reset}>
        <Button variant="ghost" icon="close" onClick={onReset}>
          Сбросить
        </Button>
      </div>
    </div>
  )
}

export default RequestFilters
