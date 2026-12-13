import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TripContext } from './TripContext.js'
import { useAuth } from './useAuth.js'
import { ApiError, onAccessTokenChange } from '../api/client.js'
import { travelMatchApi } from '../api/travelMatch.js'
import { CURRENT_EMPLOYEE_ID, EMPLOYEES } from '../data/dictionaries.js'
import { formatApiError, normalizeApiError } from '../utils/apiErrors.js'
import { canChooseInitiator } from '../utils/roles.js'
import {
  adaptComparison,
  adaptDirection,
  adaptHistoryEvent,
  adaptOption,
  adaptRequest,
  applicationStateFromHistory,
  buildRequestPayload,
} from '../utils/apiAdapters.js'

const MAX_COMPARE = 3
const IDLE_OPERATION = { status: 'idle', error: null, info: null }

// Метаданные подборок (название, ручные подборки, удаление) бэкенд пока не хранит,
// поэтому держим их локально и переживаем перезагрузку страницы.
// Сохранённые варианты хранятся на сервере (GET/POST/DELETE /trip-requests/{id}/saved-variants).
const COLLECTIONS_KEY = 'tm.collections.meta.v1'
const LEGACY_SAVED_KEY = 'tm.savedIds.v1'
// Бэкенд пока не хранит настройку «показывать варианты дороже бюджета»,
// поэтому запоминаем выбор локально, чтобы он не сбрасывался после перезагрузки.
const OVER_BUDGET_KEY = 'tm.allowOverBudget.v1'

function loadCollectionMeta() {
  try {
    const raw = window.localStorage.getItem(COLLECTIONS_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function loadOverBudgetPrefs() {
  try {
    const raw = window.localStorage.getItem(OVER_BUDGET_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function saveOverBudgetPref(requestId, allowOverBudget) {
  try {
    const prefs = loadOverBudgetPrefs()
    prefs[Number(requestId)] = Boolean(allowOverBudget)
    window.localStorage.setItem(OVER_BUDGET_KEY, JSON.stringify(prefs))
  } catch {
    // Приватный режим — просто игнорируем.
  }
}

function messageOf(error) {
  return error instanceof Error ? error.message : 'Неизвестная ошибка API'
}

function settledValue(result, { allowNotFound = true } = {}) {
  if (result.status === 'fulfilled') return result.value
  if (allowNotFound && normalizeApiError(result.reason).kind === 'not-found') return null
  throw result.reason
}

// Повторное действие во время уже выполняющегося запроса возвращает тот же promise.
// Это убирает случайные дубли POST без изменения пользовательского сценария.
// Одновременно операция получает видимый статус: loading / success / error.
function useOperationTracker() {
  const pending = useRef(new Map())
  const [operations, setOperations] = useState({})

  const updateOperation = useCallback((key, patch) => {
    setOperations((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? IDLE_OPERATION), ...patch },
    }))
  }, [])

  const runTracked = useCallback(
    (key, factory, { pendingKey = key, dedupe = true } = {}) => {
      if (dedupe && pending.current.has(pendingKey)) return pending.current.get(pendingKey)

      updateOperation(key, { status: 'loading', error: null, info: null })

      const task = Promise.resolve()
        .then(factory)
        .then((result) => {
          updateOperation(key, { status: 'success', error: null, info: null })
          return result
        })
        .catch((error) => {
          updateOperation(key, { status: 'error', error, info: normalizeApiError(error) })
          throw error
        })
        .finally(() => {
          pending.current.delete(pendingKey)
        })

      pending.current.set(pendingKey, task)
      return task
    },
    [updateOperation],
  )

  const getOperation = useCallback((key) => operations[key] ?? IDLE_OPERATION, [operations])

  const clearOperation = useCallback(
    (key) => updateOperation(key, IDLE_OPERATION),
    [updateOperation],
  )

  return { runTracked, getOperation, clearOperation, updateOperation, operations }
}

// Сотрудник из API GET /employees → модель интерфейса.
function employeeFromApi(row) {
  const fullName =
    row.full_name ||
    [row.last_name, row.first_name, row.middle_name].filter(Boolean).join(' ') ||
    ''
  return {
    id: Number(row.id),
    fullName,
    department: row.department ?? '',
    title: row.position ?? '',
    role: row.role ?? '',
    is_active: row.is_active ?? true,
    email_verified: row.email_verified ?? true,
    is_approved: row.is_approved ?? true,
  }
}

// Текущий пользователь как вариант инициатора.
function employeeFromUser(user) {
  const id = Number(user?.id)
  if (!id) return null
  const fullName =
    [user?.surname, user?.name, user?.patronymic].filter(Boolean).join(' ') || user?.email || ''
  return {
    id,
    fullName,
    department: user?.department ?? '',
    title: user?.title ?? '',
    role: user?.roleCode ?? '',
  }
}

export function TripProvider({ children }) {
  const [directions, setDirections] = useState([])
  const [requests, setRequests] = useState([])
  const [variantsByRequest, setVariantsByRequest] = useState({})
  const [historyByRequest, setHistoryByRequest] = useState({})
  const [applicationByRequest, setApplicationByRequest] = useState({})
  const [compareIds, setCompareIds] = useState({})
  const [savedIds, setSavedIds] = useState({})
  const [localSelected, setLocalSelected] = useState({})
  const [employeeRows, setEmployeeRows] = useState([]) // реальные сотрудники для выбора инициатора (GET /employees)
  const [collectionMeta, setCollectionMeta] = useState(loadCollectionMeta)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [errorInfo, setErrorInfo] = useState(null)
  const initialized = useRef(false)

  useEffect(() => {
    try {
      window.localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(collectionMeta))
    } catch {
      // Приватный режим — метаданные просто не сохранятся между сессиями.
    }
  }, [collectionMeta])

  useEffect(() => {
    // Старое локальное хранилище больше не источник истины: сохранённые варианты
    // приходят из API и привязаны к пользователю. Удаляем устаревший ключ.
    try {
      window.localStorage.removeItem(LEGACY_SAVED_KEY)
    } catch {
      // Приватный режим — просто игнорируем.
    }
  }, [])

  const tracker = useOperationTracker()
  const { runTracked, getOperation, clearOperation, updateOperation } = tracker

  const loadRequestData = useCallback(async (dto, directionsList) => {
    const requestId = Number(dto.id)
    const [optionsResult, historyResult, savedResult] = await Promise.allSettled([
      travelMatchApi.getOptions(requestId),
      travelMatchApi.getHistory(requestId),
      travelMatchApi.getSavedVariants(requestId),
    ])

    const optionDtos = settledValue(optionsResult) ?? []
    const eventDtos = settledValue(historyResult) ?? []
    const savedVariantIds = (settledValue(savedResult)?.saved_variant_ids ?? []).map(Number)
    const application = applicationStateFromHistory(eventDtos, requestId)
    const request = adaptRequest(dto, {
      directions: directionsList,
      options: optionDtos,
      application,
      allowOverBudget: loadOverBudgetPrefs()[requestId] ?? true,
    })
    const options = optionDtos.map((option) =>
      adaptOption(option, {
        participants: request.peopleCount,
        budgetPerPerson: request.budgetPerPerson,
        request,
      }),
    )

    return {
      request,
      options,
      history: eventDtos.map((event) => adaptHistoryEvent(event, request)),
      application,
      savedVariantIds,
    }
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    setErrorInfo(null)
    updateOperation('refresh', { status: 'loading', error: null, info: null })

    try {
      const [directionDtos, requestDtos] = await Promise.all([
        travelMatchApi.getDirections(),
        travelMatchApi.getRequests(),
      ])
      const directionsList = directionDtos.map(adaptDirection)
      const details = await Promise.all(
        requestDtos.map((dto) => loadRequestData(dto, directionsList)),
      )

      setDirections(directionsList)
      setRequests(details.map((item) => item.request))
      setVariantsByRequest(
        Object.fromEntries(details.map((item) => [item.request.id, item.options])),
      )
      setHistoryByRequest(
        Object.fromEntries(details.map((item) => [item.request.id, item.history])),
      )
      setApplicationByRequest(
        Object.fromEntries(details.map((item) => [item.request.id, item.application])),
      )
      setSavedIds(
        Object.fromEntries(
          details.map((item) => [item.request.id, item.savedVariantIds ?? []]),
        ),
      )
      updateOperation('refresh', { status: 'success', error: null, info: null })
      return details.map((item) => item.request)
    } catch (loadError) {
      const info = normalizeApiError(loadError)
      setError(formatApiError(loadError))
      setErrorInfo(info)
      // Сохранённые данные не очищаем: после временного сбоя экран остаётся
      // понятным, а повтор загрузки можно выполнить без перезапуска приложения.
      updateOperation('refresh', { status: 'error', error: loadError, info })
      return []
    } finally {
      setLoading(false)
    }
  }, [loadRequestData, updateOperation])

  const refreshRequest = useCallback(
    (requestId) =>
      runTracked(
        `request:${Number(requestId)}`,
        async () => {
          const [requestResult, optionsResult, historyResult, savedResult] =
            await Promise.allSettled([
              travelMatchApi.getRequest(requestId),
              travelMatchApi.getOptions(requestId),
              travelMatchApi.getHistory(requestId),
              travelMatchApi.getSavedVariants(requestId),
            ])

          if (requestResult.status === 'rejected') throw requestResult.reason

          const dto = requestResult.value
          const optionDtos = settledValue(optionsResult) ?? []
          const eventDtos = settledValue(historyResult) ?? []
          const savedVariantIds = (settledValue(savedResult)?.saved_variant_ids ?? []).map(Number)
          const application = applicationStateFromHistory(eventDtos, requestId)
          const request = adaptRequest(dto, {
            directions,
            options: optionDtos,
            application,
            allowOverBudget: loadOverBudgetPrefs()[requestId] ?? true,
          })
          const options = optionDtos.map((option) =>
            adaptOption(option, {
              participants: request.peopleCount,
              budgetPerPerson: request.budgetPerPerson,
              request,
            }),
          )

          setRequests((prev) => {
            const exists = prev.some((item) => item.id === request.id)
            return exists
              ? prev.map((item) => (item.id === request.id ? request : item))
              : [...prev, request]
          })
          setVariantsByRequest((prev) => ({ ...prev, [request.id]: options }))
          setSavedIds((prev) => ({ ...prev, [request.id]: savedVariantIds }))
          setHistoryByRequest((prev) => ({
            ...prev,
            [request.id]: eventDtos.map((event) => adaptHistoryEvent(event, request)),
          }))
          setApplicationByRequest((prev) => {
            const next = { ...prev }
            if (application) next[request.id] = application
            else delete next[request.id]
            return next
          })

          return request
        },
        { pendingKey: `request:${Number(requestId)}` },
      ),
    [directions, runTracked],
  )

  const { isAuthenticated, status: authStatus, user } = useAuth()

  // Данные основного сценария запрашиваем только когда сессия подтверждена:
  // иначе первый запрос после перезагрузки уходит без Bearer-токена и падает с 401.
  useEffect(() => {
    if (authStatus !== 'ready' || !isAuthenticated) return undefined
    if (initialized.current) return undefined
    initialized.current = true
    refresh()
    return undefined
  }, [authStatus, isAuthenticated, refresh])

  // Реальный список сотрудников для выбора инициатора: только тревел-менеджеру/админу
  // (GET /employees, server checks role; eligible_only — active + verified + approved).
  const canChooseInitiatorRole = canChooseInitiator(user)
  useEffect(() => {
    if (authStatus !== 'ready' || !isAuthenticated || !canChooseInitiatorRole) return undefined
    let cancelled = false
    travelMatchApi
      .getEmployees()
      .then((rows) => {
        if (cancelled) return
        setEmployeeRows(Array.isArray(rows) ? rows.map(employeeFromApi) : [])
      })
      .catch(() => {
        if (!cancelled) setEmployeeRows([])
      })
    return () => {
      cancelled = true
    }
  }, [authStatus, isAuthenticated, canChooseInitiatorRole, user?.id])

  // Выход или неудачная проверка сессии: сбрасываем кэш, чтобы после входа
  // другого аккаунта не показать прошлые заявки (setState — в подписке, не в effect).
  useEffect(
    () =>
      onAccessTokenChange((token) => {
        if (token) return
        initialized.current = false
        setRequests([])
        setDirections([])
        setVariantsByRequest({})
        setHistoryByRequest({})
        setApplicationByRequest({})
        setSavedIds({})
        setEmployeeRows([])
      }),
    [],
  )

  const value = useMemo(() => {
    const currentEmployee = EMPLOYEES.find((item) => item.id === CURRENT_EMPLOYEE_ID)

    const getRequest = (id) => requests.find((item) => item.id === Number(id)) ?? null
    const getDirection = (id) => directions.find((item) => item.id === Number(id)) ?? null
    const selfEmployee = employeeFromUser(user)
    const getEmployee = (id) => {
      const key = Number(id)
      return (
        employeeRows.find((item) => item.id === key) ??
        (selfEmployee && selfEmployee.id === key ? selfEmployee : null) ??
        EMPLOYEES.find((item) => item.id === key) ??
        null
      )
    }
    const getVariants = (requestId) => variantsByRequest[Number(requestId)] ?? []
    const getVariant = (id) =>
      Object.values(variantsByRequest)
        .flat()
        .find((item) => item.id === Number(id)) ?? null
    const getHistory = (requestId) => historyByRequest[Number(requestId)] ?? []
    const getSelectedIds = (requestId) => compareIds[Number(requestId)] ?? []

    const toggleCompare = (requestId, variantId) => {
      const key = Number(requestId)
      setCompareIds((prev) => {
        const current = prev[key] ?? []
        if (current.includes(Number(variantId))) {
          return { ...prev, [key]: current.filter((id) => id !== Number(variantId)) }
        }
        if (current.length >= MAX_COMPARE) return prev
        return { ...prev, [key]: [...current, Number(variantId)] }
      })
    }

    const clearCompare = (requestId) => {
      setCompareIds((prev) => ({ ...prev, [Number(requestId)]: [] }))
    }

    const saveVariant = (requestId, variantId) => {
      const key = Number(requestId)
      const optionId = Number(variantId)
      const operationKey = `save-variant:${key}:${optionId}`

      return runTracked(
        operationKey,
        async () => {
          await travelMatchApi.saveVariant(key, optionId)
          setSavedIds((prev) => {
            const current = prev[key] ?? []
            if (current.includes(optionId)) return prev
            return { ...prev, [key]: [...current, optionId] }
          })
          return { ok: true }
        },
        { pendingKey: operationKey },
      )
    }

    const unsaveVariant = (requestId, variantId) => {
      const key = Number(requestId)
      const optionId = Number(variantId)
      const operationKey = `unsave-variant:${key}:${optionId}`

      return runTracked(
        operationKey,
        async () => {
          await travelMatchApi.unsaveVariant(key, optionId)
          setSavedIds((prev) => ({
            ...prev,
            [key]: (prev[key] ?? []).filter((id) => id !== optionId),
          }))
          return { ok: true }
        },
        { pendingKey: operationKey },
      )
    }

    const chooseVariant = (requestId, variantId) => {
      const key = Number(requestId)
      const nextId = Number(variantId)
      const application = applicationByRequest[key]

      if (application && Number(application.optionId) !== nextId) {
        return {
          ok: false,
          message:
            application.status === 'created'
              ? 'Для заявки уже создана заявка на другой вариант. Замена через API не поддерживается.'
              : 'Вариант уже зафиксирован в заявке через API и не может быть заменён.',
        }
      }

      setLocalSelected((prev) => ({ ...prev, [key]: nextId }))
      return { ok: true }
    }

    const generateOptions = (requestId) => {
      const key = Number(requestId)
      const operationKey = `generate:${key}`

      return runTracked(
        operationKey,
        async () => {
          const existing = await travelMatchApi.getOptions(key)
          if (!existing.length) await travelMatchApi.generateOptions(key)
          return refreshRequest(key)
        },
        { pendingKey: operationKey },
      )
    }

    const createRequest = (values, status = 'VARIANTS_READY') => {
      const payload = buildRequestPayload(values, directions)
      const pendingKey = `create:${JSON.stringify({ payload, status })}`

      return runTracked(
        'create',
        async () => {
          const dto = await travelMatchApi.createRequest(payload)
          saveOverBudgetPref(dto.id, values.allowOverBudget !== false)
          let generationError = null

          if (status !== 'DRAFT') {
            try {
              await generateOptions(dto.id)
            } catch (generateError) {
              generationError = messageOf(generateError)
            }
          }

          const loaded = await refresh()
          const created =
            loaded.find((item) => item.id === Number(dto.id)) ??
            adaptRequest(dto, {
              directions,
              allowOverBudget: values.allowOverBudget !== false,
            })
          return { ...created, generationError }
        },
        { pendingKey },
      )
    }

    const saveApplication = (requestId, variantId) => {
      const key = Number(requestId)
      const optionId = Number(variantId)
      const operationKey = `application:${key}`

      return runTracked(
        operationKey,
        async () => {
          const events = await travelMatchApi.getHistory(key)
          const application = applicationStateFromHistory(events, key)

          if (application && Number(application.optionId) !== optionId) {
            throw new ApiError(
              'В заявке зафиксирован другой вариант. Замена через API не поддерживается.',
              {
                status: 409,
                code: 'APPLICATION_OPTION_MISMATCH',
              },
            )
          }

          if (!application) {
            await travelMatchApi.createApplication({
              request_id: key,
              option_id: optionId,
            })
            // Подтверждение (PATCH /applications) — отдельное действие руководителя
            // или тревел-менеджера, чтобы статус менялся по кнопке «Дать добро».
          } else if (application.status === 'cancelled') {
            throw new ApiError('Заявка отменена и не может быть сохранена повторно.', {
              status: 409,
              code: 'APPLICATION_CANCELLED',
            })
          }

          await refreshRequest(key)
          return { ok: true }
        },
        { pendingKey: operationKey },
      )
    }

    const setApplicationStatus = (requestId, status) => {
      const key = Number(requestId)
      const application = applicationByRequest[key]
      const operationKey = `application-status:${key}`

      if (!application?.applicationId) {
        return Promise.reject(
          new ApiError('По заявке ещё нет сохранённого варианта для согласования.', {
            status: 409,
            code: 'APPLICATION_NOT_FOUND',
          }),
        )
      }

      return runTracked(
        operationKey,
        async () => {
          await travelMatchApi.updateApplication(application.applicationId, status)
          await refreshRequest(key)
          return { ok: true }
        },
        { pendingKey: operationKey },
      )
    }

    const confirmApplication = (requestId) => setApplicationStatus(requestId, 'confirmed')

    const loadComparison = async (requestId, optionIds) => {
      const ids = [...new Set((optionIds ?? []).map(Number))]
      if (ids.length < 2 || ids.length > MAX_COMPARE) {
        throw new ApiError('Для сравнения выберите от 2 до 3 вариантов.', { status: 422 })
      }

      const request = getRequest(requestId)
      const result = await travelMatchApi.getComparison(Number(requestId), ids)
      return adaptComparison(result, { request, budgetPerPerson: request?.budgetPerPerson })
    }

    return {
      currentEmployee,
      directions,
      // Реальные сотрудники (GET /employees) для тревел-менеджера/админа;
      // для остальных остаётся локальный справочник отображения.
      employees: canChooseInitiatorRole && employeeRows.length > 0 ? employeeRows : EMPLOYEES,
      requests,
      loading,
      error,
      errorInfo,
      refresh,
      refreshRequest,
      clearError: () => {
        setError(null)
        setErrorInfo(null)
        clearOperation('refresh')
      },
      getOperation,
      isBusy: (key) => getOperation(key).status === 'loading',
      getRequest,
      getDirection,
      getEmployee,
      getVariants,
      getVariant,
      getHistory,
      getSelectedIds,
      getSavedIds: (requestId) => {
        const key = Number(requestId)
        const request = getRequest(key)
        const applicationOptionId = applicationByRequest[key]?.optionId
        const local = savedIds[key] ?? []
        return Array.from(
          new Set([
            ...(request?.savedVariantIds ?? []),
            ...(applicationOptionId ? [Number(applicationOptionId)] : []),
            ...local,
          ]),
        )
      },
      getChosenVariantId: (requestId) => {
        const request = getRequest(requestId)
        return request?.selectedVariantId ?? localSelected[Number(requestId)] ?? null
      },
      getApplication: (requestId) => applicationByRequest[Number(requestId)] ?? null,
      getCollectionMeta: (key) => collectionMeta[String(key)] ?? null,
      listManualCollections: () =>
        Object.entries(collectionMeta)
          .filter(([, meta]) => meta.manual && !meta.deleted)
          .map(([id, meta]) => ({ id, ...meta }))
          .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
      renameCollection: (key, name) => {
        const id = String(key)
        setCollectionMeta((prev) => ({ ...prev, [id]: { ...(prev[id] ?? {}), name } }))
      },
      deleteCollection: (key) => {
        const id = String(key)
        setCollectionMeta((prev) => {
          const current = prev[id]
          if (current?.manual) {
            const next = { ...prev }
            delete next[id]
            return next
          }
          return { ...prev, [id]: { ...(current ?? {}), deleted: true } }
        })
        // Для заявки-подборки снимаем сохранённые варианты на сервере.
        const numericKey = Number(id)
        if (Number.isFinite(numericKey) && id.trim() !== '') {
          const ids = savedIds[numericKey] ?? []
          ids.forEach((optionId) => {
            travelMatchApi.unsaveVariant(numericKey, optionId).catch(() => {})
          })
          setSavedIds((prev) => ({ ...prev, [numericKey]: [] }))
        }
      },
      createManualCollection: ({ name, note }) => {
        const id = `manual-${Date.now()}`
        setCollectionMeta((prev) => ({
          ...prev,
          [id]: { manual: true, name, note: note ?? '', createdAt: Date.now() },
        }))
        return id
      },
      toggleCompare,
      clearCompare,
      saveVariant,
      unsaveVariant,
      chooseVariant,
      setStatus: () => {
        // Статус определяется данными заявки из FastAPI и меняется только через saveApplication.
      },
      appendHistory: () => {
        // История формируется бэкендом; локальные записи больше не создаются.
      },
      createRequest,
      generateOptions,
      saveApplication,
      setApplicationStatus,
      confirmApplication,
      loadComparison,
      maxCompare: MAX_COMPARE,
    }
  }, [
    applicationByRequest,
    clearOperation,
    collectionMeta,
    compareIds,
    directions,
    employeeRows,
    canChooseInitiatorRole,
    error,
    errorInfo,
    getOperation,
    historyByRequest,
    loading,
    localSelected,
    refresh,
    refreshRequest,
    requests,
    runTracked,
    savedIds,
    user,
    variantsByRequest,
  ])

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>
}
