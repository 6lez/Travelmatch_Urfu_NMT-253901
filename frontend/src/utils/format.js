const moneyFormatter = new Intl.NumberFormat('ru-RU')

const MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

const pad2 = (value) => String(value).padStart(2, '0')

function parseDate(value) {
  if (!value) return null
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

export function formatMoney(value) {
  if (value === null || value === undefined) return '—'
  return `${moneyFormatter.format(value)} ₽`
}

export function formatDate(value) {
  const date = parseDate(value)
  if (!date) return value || '—'
  return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()}`
}

export function formatDateRange(from, to) {
  return `${formatDate(from)} — ${formatDate(to)}`
}

// Компактный диапазон как в макетах: 14–17.11.2026
export function formatDateRangeShort(from, to) {
  const start = parseDate(from)
  const end = parseDate(to)
  if (!start || !end) return formatDateRange(from, to)

  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
  if (sameMonth) {
    return `${pad2(start.getDate())}–${pad2(end.getDate())}.${pad2(start.getMonth() + 1)}.${start.getFullYear()}`
  }

  return formatDateRange(from, to)
}

export function getNights(from, to) {
  const start = parseDate(from)
  const end = parseDate(to)
  if (!start || !end) return 0
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000))
}

export function plural(count, forms) {
  const abs = Math.abs(count) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return forms[2]
  if (last > 1 && last < 5) return forms[1]
  if (last === 1) return forms[0]
  return forms[2]
}

// Длительность поездки: 4 дня / 3 ночи
export function formatDuration(from, to) {
  const nights = getNights(from, to)
  if (!nights) return formatDateRangeShort(from, to)
  const days = nights + 1
  return `${days} ${plural(days, ['день', 'дня', 'дней'])} / ${nights} ${plural(nights, ['ночь', 'ночи', 'ночей'])}`
}

export function formatDayMonth(value) {
  const date = parseDate(value)
  if (!date) return ''
  return `${date.getDate()} ${MONTHS_GENITIVE[date.getMonth()]}`
}

export function getInitials(fullName = '') {
  return fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

// Номер заявки в формате макета: TM-0001
export function formatRequestId(id) {
  if (id === null || id === undefined) return '—'
  return `TM-${String(id).padStart(4, '0')}`
}

// Номер варианта в формате макета: V-101
export function formatVariantId(id) {
  if (id === null || id === undefined) return '—'
  return `V-${String(id).padStart(3, '0')}`
}
