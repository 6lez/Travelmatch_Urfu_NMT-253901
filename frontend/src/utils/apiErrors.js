const FIELD_LABELS = {
  origin_city_id: 'Город отправления',
  destination_city_id: 'Город назначения',
  departure_date: 'Дата выезда',
  return_date: 'Дата возвращения',
  people_count: 'Число участников',
  budget_per_person: 'Бюджет на человека',
  allow_over_budget: 'Превышение бюджета',
  travel_style: 'Стиль поездки',
  request_id: 'Заявка',
  option_id: 'Вариант',
  option_ids: 'Варианты для сравнения',
  status: 'Статус',
}

function fieldLabel(value) {
  if (!value) return 'Поле'
  return FIELD_LABELS[value] ?? value.replaceAll('_', ' ')
}

function collectDetails(error) {
  const source = error?.errors ?? error?.details
  if (!Array.isArray(source)) return []

  return source
    .map((item) => {
      if (typeof item === 'string') return item
      const location = Array.isArray(item?.loc) ? item.loc.filter((part) => part !== 'body') : []
      const field = fieldLabel(location.at(-1) ?? item?.field ?? item?.loc)
      const message = item?.msg ?? item?.message ?? item?.detail
      return message ? `${field}: ${message}` : null
    })
    .filter(Boolean)
}

function normalizeMessage(error) {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  if (error && typeof error === 'object') return error.message ?? error.messageRu ?? ''
  return ''
}

export function normalizeApiError(error) {
  const status = Number(error?.status) || 0
  const code = error?.code ?? null
  const rawMessage = normalizeMessage(error)
  const details = collectDetails(error)
  const info = {
    status,
    code,
    details,
    message: rawMessage || 'Неизвестная ошибка запроса.',
    title: 'Ошибка запроса',
    kind: 'api',
    retryable: false,
  }

  if (code === 'NETWORK' || status === 0) {
    return {
      ...info,
      kind: 'network',
      title: 'Нет связи с сервером',
      message: rawMessage || 'Не удалось соединиться с API. Проверьте адрес сервера и сеть.',
      retryable: true,
    }
  }

  if (code === 'TIMEOUT') {
    return {
      ...info,
      kind: 'timeout',
      title: 'Сервер не ответил вовремя',
      message: rawMessage || 'Превышено время ожидания ответа. Повторите действие.',
      retryable: true,
    }
  }

  if (status === 404) {
    return {
      ...info,
      kind: 'not-found',
      title: 'Данные не найдены',
      message: rawMessage || 'Запрошенный объект не существует или был удалён.',
      retryable: false,
    }
  }

  if (status === 409) {
    return {
      ...info,
      kind: 'conflict',
      title: 'Конфликт состояния',
      message: rawMessage || 'Действие нельзя выполнить с текущим состоянием заявки.',
      retryable: false,
    }
  }

  if (status === 422) {
    const prefix = rawMessage || 'Проверьте данные формы.'
    return {
      ...info,
      kind: 'validation',
      title: 'Некорректные данные',
      message: prefix,
      details,
      retryable: false,
    }
  }

  if (status >= 500) {
    return {
      ...info,
      kind: 'server',
      title: 'Ошибка на сервере',
      message: rawMessage || 'Сервер временно недоступен. Повторите действие позже.',
      retryable: true,
    }
  }

  return info
}

export function formatApiError(error) {
  const info = normalizeApiError(error)
  if (!info.details.length) return info.message
  return `${info.message} ${info.details.slice(0, 3).join('; ')}`.trim()
}

export function isRetryableError(error) {
  return normalizeApiError(error).retryable
}
