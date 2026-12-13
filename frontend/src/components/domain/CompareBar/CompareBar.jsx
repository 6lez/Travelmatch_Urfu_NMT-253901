import { useNavigate } from 'react-router-dom'
import { useTrip } from '../../../context/useTrip.js'
import { useToast } from '../../../context/useToast.js'
import { formatMoney, formatVariantId } from '../../../utils/format.js'

function CompareBar({ requestId }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { getSelectedIds, getVariants, toggleCompare, clearCompare } = useTrip()

  const selectedIds = getSelectedIds(requestId)
  const selectedVariants = getVariants(requestId).filter((variant) =>
    selectedIds.includes(variant.id),
  )

  const handleRemove = (variant) => {
    toggleCompare(requestId, variant.id)
    toast(`Вариант ${formatVariantId(variant.id)} убран из сравнения`)
  }

  const handleCompare = () => {
    if (selectedIds.length < 2) {
      toast('Для сравнения выберите минимум 2 варианта', 'error')
      return
    }
    navigate(`/requests/${requestId}/compare`)
  }

  const handleClear = () => {
    if (!selectedIds.length) return
    clearCompare(requestId)
    toast('Сравнение очищено')
  }

  return (
    <aside className="cmpbar" aria-label="Панель сравнения">
      <span className="cmpbar__t">Сравнение</span>
      <div className="cmpbar__items">
        {selectedVariants.length ? (
          selectedVariants.map((variant) => (
            <span key={variant.id} className="cmpbar__chip">
              {formatVariantId(variant.id)} · {formatMoney(variant.cost?.perPerson)}
              <button
                type="button"
                onClick={() => handleRemove(variant)}
                title="Убрать"
                aria-label={`Убрать ${formatVariantId(variant.id)} из сравнения`}
              >
                ×
              </button>
            </span>
          ))
        ) : (
          <span className="cmpbar__empty">
            Выберите 2–3 варианта кнопкой «В сравнение»
          </span>
        )}
      </div>
      <button
        type="button"
        className="btn btn--sm"
        disabled={selectedIds.length < 2}
        onClick={handleCompare}
      >
        Сравнить ({selectedIds.length})
      </button>
      <button
        type="button"
        className="btn btn--sm btn--ghost"
        style={{ color: '#B9C7D3' }}
        onClick={handleClear}
      >
        Очистить
      </button>
    </aside>
  )
}

export default CompareBar
