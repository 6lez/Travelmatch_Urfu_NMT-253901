import { CURRENT_EMPLOYEE_ID } from '../data/dictionaries.js'
import { formatDateRangeShort, formatVariantId } from './format.js'

const MEDIA_TONES = ['a', 'b', 'c', 'd']
const MEDIA_ICONS = {
  transfer: 'bus',
  accommodation: 'bed',
  meal: 'meal',
  excursion: 'camera',
  evening: 'moon',
}

const ENTITY_NAMES = {
  TripRequest: 'Заявка',
  TripApplication: 'Заявка на вариант',
  Destination: 'Направление',
  Offer: 'Предложение',
}

const ACTION_NAMES = {
  created: 'создана',
  updated: 'изменена',
  deleted: 'удалена',
  options_generated: 'сформированы варианты',
  status_changed: 'изменён статус',
}

export function adaptDirection(dto) {
  return { id: dto.id, city: dto.name, isActive: dto.is_active }
}

export function centsToRubles(cents) {
  if (cents === null || cents === undefined) return null
  return Math.round((Number(cents) || 0) / 100)
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function addDays(value, days) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return ''
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return date.toISOString().slice(0, 10)
}

function parseIsoDay(value) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
}

export function buildItinerary(request, variant) {
  if (!request) return []

  const start = parseIsoDay(request.departureDate) ?? new Date(Date.UTC(2026, 0, 1))
  const end = parseIsoDay(request.returnDate) ?? new Date(start.getTime() + 3 * 24 * 60 * 60 * 1000)
  const nights = Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000))
  const dayCount = Math.max(1, nights + 1)

  const defaultTexts = Array.from({ length: dayCount }, (_, index) => {
    if (index === 0) return 'Прибытие, трансфер и заселение в отель'
    if (index === dayCount - 1) return 'Трансфер в аэропорт и вылет'
    if (index === 1) return 'Экскурсионная программа'
    return 'Свободный день'
  })
  const texts = variant?.days?.length > 0 ? variant.days : defaultTexts

  return texts.map((text, index) => ({
    dayIndex: index + 1,
    date: addDays(request.departureDate, index),
    text,
  }))
}

function inferTransferType(title = '') {
  const value = title.toLowerCase()
  if (value.includes('самолёт') || value.includes('самолет') || value.includes('авиа'))
    return 'PLANE'
  if (value.includes('поезд') || value.includes('сапсан')) return 'TRAIN'
  if (value.includes('минивэн') || value.includes('минивен')) return 'MINIVAN'
  if (value.includes('автобус')) return 'BUS'
  return 'OTHER'
}

function buildVariantDays(request, items) {
  const nights =
    request?.departureDate && request?.returnDate
      ? Math.max(
          1,
          Math.round(
            (new Date(`${request.returnDate}T00:00:00Z`) -
              new Date(`${request.departureDate}T00:00:00Z`)) /
              86400000,
          ),
        )
      : 3

  const texts = [
    `Прибытие, трансфер: ${items.transfer?.[0]?.title ?? 'трансфер'}, заселение: ${items.accommodation?.[0]?.title ?? 'проживание'}`,
  ]
  for (let day = 1; day < nights; day += 1) {
    const parts = [
      items.meal?.[0]?.title && `Питание: ${items.meal[0].title}`,
      items.excursion?.length &&
        `Экскурсии: ${items.excursion.map((item) => item.title).join(', ')}`,
      items.evening?.[0]?.title && `Вечерняя программа: ${items.evening[0].title}`,
    ].filter(Boolean)
    texts.push(parts.length ? parts.join('. ') : 'Свободный день')
  }
  texts.push('Завтрак, трансфер и вылет')

  return texts
}

export function adaptOption(dto, { participants = 1, budgetPerPerson = 0, request = null } = {}) {
  const items = (dto.items ?? []).reduce((acc, item) => {
    const key = item.category ?? 'other'
    acc[key] = [...(acc[key] ?? []), item]
    return acc
  }, {})

  const perPerson = Math.ceil((Number(dto.total_price_cents) || 0) / participants / 100)
  const group = centsToRubles(dto.total_price_cents)
  const transferTitle = items.transfer?.[0]?.title ?? 'Трансфер'
  const accommodationTitle = items.accommodation?.[0]?.title ?? 'Проживание'
  const excursionTitles = (items.excursion ?? []).map((item) => item.title)
  const title = `${transferTitle} + ${accommodationTitle}`

  return {
    id: dto.id,
    requestId: dto.request_id,
    title,
    transfer: { type: inferTransferType(transferTitle), title: transferTitle },
    accommodation: { title: accommodationTitle },
    meal: { title: items.meal?.[0]?.title ?? '—' },
    excursions: excursionTitles.map((titleItem) => ({ title: titleItem })),
    eveningProgram: { title: items.evening?.[0]?.title ?? '—' },
    cost: {
      perPerson,
      group,
      totalCents: Number(dto.total_price_cents) || 0,
    },
    currency: dto.currency ?? 'RUB',
    isOverBudget: Boolean(budgetPerPerson) && perPerson > budgetPerPerson,
    mediaTone: MEDIA_TONES[Number(dto.id) % MEDIA_TONES.length],
    mediaIcon: MEDIA_ICONS.transfer,
    comfort: budgetPerPerson && perPerson > budgetPerPerson ? 'повышенный' : 'оптимальный',
    about: [
      `Трансфер: ${transferTitle}.`,
      `Проживание: ${accommodationTitle}.`,
      `Питание: ${items.meal?.[0]?.title ?? '—'}.`,
      `Экскурсии: ${excursionTitles.join(', ') || '—'}.`,
      `Вечерняя программа: ${items.evening?.[0]?.title ?? '—'}.`,
    ].join(' '),
    days: buildVariantDays(request, items),
    items: dto.items ?? [],
  }
}

export function applicationStateFromHistory(events, requestId) {
  const applicationEvents = (events ?? [])
    .filter(
      (event) =>
        event.entity === 'TripApplication' && Number(event.request_id) === Number(requestId),
    )
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

  const created = [...applicationEvents].reverse().find((event) => event.action === 'created')
  const changed = [...applicationEvents]
    .reverse()
    .find((event) => event.action === 'status_changed')
  const state = changed?.after ?? created?.after ?? null

  if (!state) return null

  return {
    applicationId: state.id,
    optionId: state.option_id,
    status: state.status,
  }
}

export function adaptRequest(
  dto,
  { directions = [], options = [], application = null, allowOverBudget = true } = {},
) {
  const findCityId = (name) =>
    directions.find(
      (direction) => direction.city.toLowerCase() === String(name ?? '').toLowerCase(),
    )?.id ?? null
  const destinationName =
    dto.destination?.name ??
    dto.destination_name ??
    directions.find((direction) => direction.id === Number(dto.destination_id))?.city ??
    '—'

  // Статус заявки выводится из статуса TripApplication:
  // created — вариант выбран, confirmed — согласован, cancelled — отклонён.
  const status = application
    ? ({ confirmed: 'APPROVED', cancelled: 'REJECTED', created: 'SELECTED' }[
        application.status
      ] ?? 'DRAFT')
    : options.length
      ? 'VARIANTS_READY'
      : 'DRAFT'

  return {
    id: dto.id,
    initiatorId: Number(dto.initiator_id) || CURRENT_EMPLOYEE_ID,
    originCityId: findCityId(dto.departure_city),
    destinationCityId:
      findCityId(destinationName) ?? (dto.destination_id ? Number(dto.destination_id) : null),
    departureCityName: dto.departure_city,
    destinationCityName: destinationName,
    departureDate: dto.start_date,
    returnDate: dto.end_date,
    peopleCount: dto.participants,
    budgetPerPerson:
      centsToRubles(dto.max_budget_cents) === null
        ? null
        : Math.round(centsToRubles(dto.max_budget_cents) / Math.max(1, dto.participants)),
    travelStyle: dto.travel_style,
    allowOverBudget,
    status,
    selectedVariantId: application?.optionId ?? null,
    savedVariantIds: application ? [application.optionId] : [],
    applicationId: application?.applicationId ?? null,
    applicationStatus: application?.status ?? null,
    createdAt: formatDateTime(dto.created_at),
    createdAtIso: dto.created_at,
  }
}

export function adaptHistoryEvent(event, request) {
  const after = event.after ?? {}
  const before = event.before ?? {}
  let title = `${ENTITY_NAMES[event.entity] ?? event.entity}: ${ACTION_NAMES[event.action] ?? event.action}`
  let tone

  if (event.entity === 'TripRequest' && event.action === 'created') {
    title = `Заявка ${request?.id ? `TM-${String(request.id).padStart(4, '0')}` : ''} создана: ${request?.destinationCityName ?? after.destination_name ?? '—'}, ${formatDateRangeShort(request?.departureDate, request?.returnDate)}, ${after.participants ?? '—'} чел.`
    tone = 'key'
  }

  if (event.entity === 'TripRequest' && event.action === 'options_generated') {
    title = `Сформировано ${after.options?.length ?? 0} вариантов из справочника предложений`
  }

  if (event.entity === 'TripApplication' && event.action === 'created') {
    title = `Создана заявка на вариант ${formatVariantId(after.option_id)}`
    tone = 'key'
  }

  if (event.entity === 'TripApplication' && event.action === 'status_changed') {
    title =
      after.status === 'confirmed'
        ? `Заявка подтверждена, вариант ${formatVariantId(after.option_id ?? before.option_id)} зафиксирован`
        : 'Заявка отменена'
    tone = after.status === 'confirmed' ? 'ok' : undefined
  }

  return {
    id: event.id,
    type: event.action,
    time: formatDateTime(event.created_at),
    title,
    actor: 'Система',
    tone,
  }
}

export function adaptComparison(dto, { request, budgetPerPerson = 0 } = {}) {
  const options = (dto.options ?? []).map((row) => {
    const items = Object.values(row.components ?? {}).flatMap((component) => component.items ?? [])
    return adaptOption(
      {
        id: row.option_id,
        request_id: dto.request_id,
        total_price_cents: row.total_price_cents,
        currency: dto.currency,
        items,
      },
      { participants: dto.participants ?? 1, budgetPerPerson, request },
    )
  })

  return {
    requestId: dto.request_id,
    currency: dto.currency ?? 'RUB',
    participants: dto.participants ?? 0,
    nights: dto.nights ?? 0,
    days: dto.days ?? 0,
    categories: dto.categories ?? [],
    options,
    summary: dto.summary ?? {},
  }
}

export function buildRequestPayload(values, directions = []) {
  const origin = directions.find((direction) => direction.id === Number(values.originCityId))
  const initiatorId = Number(values.initiatorId)

  return {
    destination_id: Number(values.destinationCityId),
    departure_city: origin?.city ?? 'Не указано',
    start_date: values.departureDate,
    end_date: values.returnDate,
    participants: Number(values.peopleCount),
    travel_style: values.travelStyle ?? 'mixed',
    // Backend хранит общий бюджет на группу; интерфейс показывает бюджет на человека.
    // Бюджет сохраняем всегда: «показывать варианты дороже» — отдельная настройка,
    // она не должна обнулять лимит заявки.
    max_budget_cents: Math.round(
      Number(values.budgetPerPerson) * Number(values.peopleCount) * 100,
    ),
    // Инициатора применяет сервер: сотруднику разрешён только собственный id.
    ...(Number.isInteger(initiatorId) && initiatorId > 0 ? { initiator_id: initiatorId } : {}),
  }
}
