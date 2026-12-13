import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useToast } from '../../context/useToast.js'
import { useTrip } from '../../context/useTrip.js'
import Alert from '../../components/common/Alert/Alert.jsx'
import ErrorState from '../../components/common/ErrorState/ErrorState.jsx'
import Badge from '../../components/common/Badge/Badge.jsx'
import Button from '../../components/common/Button/Button.jsx'
import Card from '../../components/common/Card/Card.jsx'
import EmptyState from '../../components/common/EmptyState/EmptyState.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import StatusBadge from '../../components/common/StatusBadge/StatusBadge.jsx'
import RequestSummary from '../../components/domain/RequestSummary/RequestSummary.jsx'
import { formatApiError } from '../../utils/apiErrors.js'
import { formatMoney, formatRequestId, formatVariantId } from '../../utils/format.js'
import { canConfirmApplication } from '../../utils/roles.js'
import styles from './RequestPage.module.css'

function RequestPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const {
    getRequest,
    getDirection,
    getEmployee,
    getVariants,
    getVariant,
    getSelectedIds,
    getSavedIds,
    getChosenVariantId,
    getApplication,
    toggleCompare,
    confirmApplication,
    setApplicationStatus,
    getOperation,
    loading,
    errorInfo,
    refresh,
  } = useTrip()

  const request = getRequest(id)

  if (loading && !request) {
    return (
      <PageLoading
        title="Загружаем заявку"
        description="Параметры и варианты получаем из FastAPI."
      />
    )
  }

  if (!request) {
    if (errorInfo) {
      return <ErrorState error={errorInfo} onRetry={refresh} retrying={loading} />
    }

    return (
      <EmptyState
        title="Заявка не найдена"
        description="Возможно, заявка была удалена или ссылка неверна."
        actions={<Button onClick={() => navigate('/requests')}>К списку заявок</Button>}
      />
    )
  }

  const destination = {
    ...getDirection(request.destinationCityId),
    city: request.destinationCityName ?? getDirection(request.destinationCityId)?.city,
  }
  const origin = {
    ...getDirection(request.originCityId),
    city: request.departureCityName ?? getDirection(request.originCityId)?.city,
  }
  const initiator = getEmployee(request.initiatorId)
  const variants = getVariants(request.id)
  const savedIds = getSavedIds(request.id)
  const savedVariants = variants.filter((variant) => savedIds.includes(variant.id))
  const chosenVariantId = getChosenVariantId(request.id)
  const selectedVariant = chosenVariantId ? getVariant(chosenVariantId) : null
  const compareIds = getSelectedIds(request.id)
  const application = getApplication(request.id)
  const canConfirm = canConfirmApplication(user)
  const statusOperation = getOperation(`application-status:${Number(request.id)}`)
  const statusBusy = statusOperation.status === 'loading'

  const handleConfirm = async () => {
    try {
      await confirmApplication(request.id)
      toast(`Заявка ${formatRequestId(request.id)} согласована`, 'success')
    } catch (confirmError) {
      toast(formatApiError(confirmError), 'error')
    }
  }

  const handleReject = async () => {
    try {
      await setApplicationStatus(request.id, 'cancelled')
      toast(`Заявка ${formatRequestId(request.id)} отклонена`, 'success')
    } catch (rejectError) {
      toast(formatApiError(rejectError), 'error')
    }
  }

  const approvalContent = (() => {
    if (!application) {
      return (
        <p className={styles.muted}>
          Согласование станет доступно после того, как инициатор сохранит итоговый вариант.
        </p>
      )
    }

    if (application.status === 'confirmed') {
      return (
        <>
          <Badge tone="success" dot>
            Согласовано
          </Badge>
          <p className={styles.muted} style={{ marginTop: 10 }}>
            Заявка подтверждена. Можно переходить к бронированию у поставщика.
          </p>
        </>
      )
    }

    if (application.status === 'cancelled') {
      return (
        <>
          <Badge tone="danger" dot>
            Отклонено
          </Badge>
          <p className={styles.muted} style={{ marginTop: 10 }}>
            Заявка отклонена. Инициатор может сохранить другой вариант.
          </p>
        </>
      )
    }

    return (
      <>
        <Badge tone="warning" dot>
          Ожидает согласования
        </Badge>
        <p className={styles.muted} style={{ marginTop: 10 }}>
          {canConfirm
            ? 'Вариант сохранён инициатором. Подтвердите заявку, чтобы перевести её в статус «Согласовано».'
            : 'Вариант сохранён. Заявку должен подтвердить руководитель подразделения или тревел-менеджер.'}
        </p>
        {canConfirm && (
          <div className={styles.footActions} style={{ marginTop: 12 }}>
            <Button
              block
              icon="check"
              loading={statusBusy}
              disabled={statusBusy}
              onClick={handleConfirm}
            >
              Дать добро
            </Button>
            <Button block variant="secondary" disabled={statusBusy} onClick={handleReject}>
              Отклонить
            </Button>
          </div>
        )}
      </>
    )
  })()

  const isOver = (variant) =>
    Boolean(request.budgetPerPerson) && (variant.cost?.perPerson ?? 0) > request.budgetPerPerson

  const handleCompareSaved = () => {
    savedVariants.forEach((variant) => {
      if (!compareIds.includes(variant.id)) toggleCompare(request.id, variant.id)
    })
    navigate(`/requests/${request.id}/compare`)
  }

  const renderVariantButton = (variant) => (
    <button
      key={variant.id}
      type="button"
      className={styles.savedItem}
      onClick={() => navigate(`/requests/${request.id}/variants/${variant.id}`)}
    >
      <span className={styles.savedTop}>
        <span className={styles.savedName}>{variant.title}</span>
        <span className={styles.savedId}>{formatVariantId(variant.id)}</span>
      </span>
      <span className={styles.savedBottom}>
        <span className={styles.savedMeta}>{variant.comfort ?? '—'}</span>
        <span className={isOver(variant) ? styles.savedPriceOver : styles.savedPrice}>
          {formatMoney(variant.cost?.perPerson)}
        </span>
      </span>
    </button>
  )

  return (
    <section>
      <PageHeader
        breadcrumbs={[
          { label: 'Заявки', to: '/requests' },
          { label: `Заявка ${formatRequestId(request.id)}` },
        ]}
        title={
          <>
            Заявка {formatRequestId(request.id)}
            <span className={styles.idTag}>{destination?.city ?? '—'}</span>
          </>
        }
        meta={
          <>
            <StatusBadge status={request.status} />
            <span className="muted">
              создана {request.createdAt}
              {initiator ? ` · ${initiator.fullName}` : ''}
            </span>
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              icon="clock"
              onClick={() => navigate(`/requests/${request.id}/history`)}
            >
              История
            </Button>
            <Button icon="search" onClick={() => navigate(`/requests/${request.id}/variants`)}>
              Подобрать варианты
            </Button>
          </>
        }
      />

      <div className="cols cols--2">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card
            title="Параметры заявки"
            actions={
              <Button
                variant="ghost"
                size="sm"
                icon="edit"
                onClick={() => navigate('/requests/new')}
              >
                Изменить
              </Button>
            }
          >
            <RequestSummary
              request={request}
              origin={origin}
              destination={destination}
              initiator={initiator}
            />
          </Card>

          <Card
            title="Сохранённые варианты"
            subtitle="можно сравнить и обосновать выбор"
            footer={
              <>
                <span className="muted">Итоговый вариант — только один из списка</span>
                <span style={{ flex: 1 }} />
                <Button
                  variant="secondary"
                  size="sm"
                  icon="columns"
                  disabled={savedVariants.length < 2}
                  onClick={handleCompareSaved}
                >
                  Сравнить сохранённые
                </Button>
              </>
            }
          >
            {savedVariants.length ? (
              <div className={styles.savedList}>
                {savedVariants.map((variant) => renderVariantButton(variant))}
              </div>
            ) : (
              <p className={styles.muted}>
                Варианты пока не сохранены. Запустите подбор и сохраните подходящие предложения.
              </p>
            )}
          </Card>
        </div>

        <div className="sticky-col" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Card
            title="Выбранный вариант"
            actions={<Badge tone="selected">итог</Badge>}
            footer={
              <div className={styles.footActions}>
                <Button
                  block
                  icon="doc"
                  disabled={!selectedVariant}
                  onClick={() => navigate(`/requests/${request.id}/program`)}
                >
                  Открыть итоговую программу
                </Button>
                <Button
                  block
                  variant="secondary"
                  onClick={handleCompareSaved}
                  disabled={Boolean(application)}
                >
                  Сравнить и заменить выбор
                </Button>
              </div>
            }
          >
            {selectedVariant ? (
              <div className={styles.selected}>
                <div className={styles.savedTop}>
                  <span className={styles.savedName}>{selectedVariant.title}</span>
                  <span className={styles.savedId}>{formatVariantId(selectedVariant.id)}</span>
                </div>
                <div className={styles.savedBottom}>
                  <span className={styles.savedMeta}>{selectedVariant.comfort ?? '—'}</span>
                  <span className={styles.selectedPrice}>
                    {formatMoney(selectedVariant.cost?.perPerson)}/чел.
                  </span>
                </div>
                <div className={styles.selectedMeta}>
                  <Icon name="users" size="sm" />
                  {request.peopleCount} человек ·{' '}
                  {formatMoney(
                    selectedVariant.cost?.group ??
                      (selectedVariant.cost?.perPerson ?? 0) * request.peopleCount,
                  )}{' '}
                  на группу
                </div>
              </div>
            ) : (
              <p className={styles.muted}>
                Итоговый вариант не выбран. Откройте сравнение и зафиксируйте подходящее
                предложение.
              </p>
            )}
          </Card>

          <Card title="Согласование заявки" subtitle="решение руководителя или тревел-менеджера">
            {approvalContent}
          </Card>

          <Alert tone="info" title="Параметры выбранного варианта фиксируются в заявке">
            Любое изменение параметров поездки требует повторного подтверждения выбранного варианта.
          </Alert>
        </div>
      </div>
    </section>
  )
}

export default RequestPage
