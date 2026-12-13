import StatusBadge from '../../common/StatusBadge/StatusBadge.jsx'
import Button from '../../common/Button/Button.jsx'
import { formatDateRangeShort, formatMoney, formatRequestId } from '../../../utils/format.js'
import styles from './RequestTable.module.css'

function RequestTable({ requests = [], directions = [], employees = [], onOpen }) {
  const directionCity = (id) => directions.find((item) => item.id === Number(id))?.city ?? '—'
  const initiator = (id) => employees.find((item) => item.id === Number(id))

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Заявка</th>
            <th>Сотрудник-инициатор</th>
            <th>Направление</th>
            <th>Даты</th>
            <th className={styles.num}>Чел.</th>
            <th className={styles.num}>Бюджет, ₽/чел.</th>
            <th>Статус</th>
            <th aria-label="Действия" />
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => {
            const employee = initiator(request.initiatorId)

            return (
              <tr key={request.id}>
                <td data-label="Заявка">
                  <div className={styles.idCell}>
                    <button
                      type="button"
                      className={styles.id}
                      onClick={() => onOpen?.(request.id)}
                    >
                      {formatRequestId(request.id)}
                    </button>
                    <span className={styles.sub}>
                      {request.status === 'DRAFT' ? 'черновик' : 'заявка на группу'}
                    </span>
                  </div>
                </td>
                <td data-label="Инициатор">
                  <div>{employee?.fullName ?? '—'}</div>
                  <div className={styles.sub}>
                    {employee?.department ?? 'подразделение не указано'}
                  </div>
                </td>
                <td data-label="Направление">
                  <div>
                    {request.destinationCityName ?? directionCity(request.destinationCityId)}
                  </div>
                  <div className={styles.sub}>
                    из {request.departureCityName ?? directionCity(request.originCityId)}
                  </div>
                </td>
                <td data-label="Даты">
                  {formatDateRangeShort(request.departureDate, request.returnDate)}
                </td>
                <td data-label="Человек" className={styles.num}>
                  {request.peopleCount}
                </td>
                <td data-label="Бюджет, ₽/чел." className={styles.num}>
                  {formatMoney(request.budgetPerPerson)}
                </td>
                <td data-label="Статус">
                  <StatusBadge status={request.status} />
                </td>
                <td className={styles.action}>
                  <Button size="sm" variant="secondary" onClick={() => onOpen?.(request.id)}>
                    Открыть
                  </Button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default RequestTable
