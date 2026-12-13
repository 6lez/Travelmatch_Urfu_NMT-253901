// Единые правила и сообщения клиентской валидации.
// Каждое правило получает значение поля (и все значения формы) и возвращает
// текст ошибки либо null. Так сообщения хранятся в одном месте и не дублируются.

import { TRAVEL_STYLE_VALUES } from '../data/dictionaries.js'

export const VALIDATION_MESSAGES = {
  initiatorRequired: 'Выберите сотрудника-инициатора',
  originRequired: 'Укажите пункт отправления',
  destinationRequired: 'Укажите направление',
  sameCities: 'Пункты отправления и назначения не должны совпадать',
  departureRequired: 'Укажите дату отправления',
  departureInvalid: 'Дата отправления должна быть в формате ГГГГ-ММ-ДД',
  departurePast: 'Дата отправления не может быть в прошлом',
  returnRequired: 'Укажите дату возвращения',
  returnInvalid: 'Дата возвращения должна быть в формате ГГГГ-ММ-ДД',
  returnBeforeDeparture: 'Дата возвращения должна быть позже даты отправления',
  peopleRequired: 'Укажите число путешественников',
  peopleInteger: 'Число путешественников должно быть целым',
  peopleRange: 'Число путешественников — от 1 до 100',
  budgetRequired: 'Укажите бюджет на человека',
  budgetInteger: 'Бюджет должен быть целым числом',
  budgetPositive: 'Укажите бюджет больше нуля',
  travelStyleRequired: 'Выберите предпочтения по формату поездки',
  travelStyleInvalid: 'Недопустимый формат поездки',
  maxPriceInteger: 'Введите целое число больше нуля',
}

export function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === ''
}

// Строгий разбор даты в формате ГГГГ-ММ-ДД: несуществующие даты
// (например, 2026-02-31) считаются невалидными.
export function parseIsoDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? ''))
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }

  return date
}

export function toIsoDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function todayIsoDate() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return toIsoDate(today)
}

export const rules = {
  required: (message) => (value) => (isBlank(value) ? message : null),

  integer: (message) => (value) => {
    if (isBlank(value)) return null
    const number = Number(value)
    return Number.isInteger(number) ? null : message
  },

  numberRange: (min, max, message) => (value) => {
    if (isBlank(value)) return null
    const number = Number(value)
    if (!Number.isFinite(number) || number < min || number > max) return message
    return null
  },

  positiveInteger: (message) => (value) => {
    if (isBlank(value)) return null
    const number = Number(value)
    return Number.isInteger(number) && number > 0 ? null : message
  },

  isoDate: (message) => (value) => (isBlank(value) || parseIsoDate(value) ? null : message),

  dateNotBefore: (minIso, message) => (value) => {
    const date = parseIsoDate(value)
    const min = parseIsoDate(minIso)
    if (!date || !min) return null
    return date < min ? message : null
  },

  dateAfter: (otherField, message) => (value, values) => {
    const date = parseIsoDate(value)
    const other = parseIsoDate(values?.[otherField])
    if (!date || !other) return null
    return date <= other ? message : null
  },

  differentFrom: (otherField, message) => (value, values) => {
    if (isBlank(value) || isBlank(values?.[otherField])) return null
    return String(value) === String(values[otherField]) ? message : null
  },

  oneOf: (allowed, message) => (value) =>
    isBlank(value) || allowed.includes(String(value)) ? null : message,
}

export function collectErrors(values, schema) {
  const errors = {}

  Object.entries(schema).forEach(([field, fieldRules]) => {
    for (const rule of fieldRules) {
      const message = rule(values?.[field], values)
      if (message) {
        errors[field] = message
        break
      }
    }
  })

  return errors
}

export function validateTripParams(values, minDate = todayIsoDate()) {
  const messages = VALIDATION_MESSAGES

  return collectErrors(values, {
    initiatorId: [rules.required(messages.initiatorRequired)],
    originCityId: [rules.required(messages.originRequired)],
    destinationCityId: [
      rules.required(messages.destinationRequired),
      rules.differentFrom('originCityId', messages.sameCities),
    ],
    departureDate: [
      rules.required(messages.departureRequired),
      rules.isoDate(messages.departureInvalid),
      rules.dateNotBefore(minDate, messages.departurePast),
    ],
    returnDate: [
      rules.required(messages.returnRequired),
      rules.isoDate(messages.returnInvalid),
      rules.dateAfter('departureDate', messages.returnBeforeDeparture),
    ],
    peopleCount: [
      rules.required(messages.peopleRequired),
      rules.integer(messages.peopleInteger),
      rules.numberRange(1, 100, messages.peopleRange),
    ],
    travelStyle: [
      rules.required(messages.travelStyleRequired),
      rules.oneOf(TRAVEL_STYLE_VALUES, messages.travelStyleInvalid),
    ],
    budgetPerPerson: [
      rules.required(messages.budgetRequired),
      rules.integer(messages.budgetInteger),
      rules.positiveInteger(messages.budgetPositive),
    ],
  })
}

export function validateMaxPrice(value) {
  if (isBlank(value)) return null
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? null : VALIDATION_MESSAGES.maxPriceInteger
}
