import DescriptionList from '../../common/DescriptionList/DescriptionList.jsx'
import { formatDateRangeShort, formatDuration, formatMoney, plural } from '../../../utils/format.js'

function RequestSummary({ request, origin, destination, initiator }) {
  if (!request) return null

  const groupBudget = request.budgetPerPerson ? request.budgetPerPerson * request.peopleCount : null
  const initiatorLabel = initiator
    ? `${initiator.fullName}${initiator.department ? ` · ${initiator.department}` : ''}`
    : '—'

  const items = [
    { term: 'Сотрудник-инициатор', value: initiatorLabel },
    {
      term: 'Пункт отправления',
      value: request.departureCityName ?? origin?.city ?? '—',
    },
    {
      term: 'Направление',
      value: request.destinationCityName ?? destination?.city ?? '—',
    },
    {
      term: 'Даты',
      value: `${formatDateRangeShort(request.departureDate, request.returnDate)} · ${formatDuration(request.departureDate, request.returnDate)}`,
    },
    {
      term: 'Путешественников',
      value: `${request.peopleCount} ${plural(request.peopleCount, ['человек', 'человека', 'человек'])}`,
    },
    {
      term: 'Бюджет на человека',
      value: request.budgetPerPerson
        ? `${formatMoney(request.budgetPerPerson)} · ${formatMoney(groupBudget)} на группу`
        : 'не задан',
    },
    {
      term: 'Варианты дороже бюджета',
      value: request.allowOverBudget ? 'показывать с пометкой' : 'скрывать',
    },
  ]

  return <DescriptionList items={items} />
}

export default RequestSummary
