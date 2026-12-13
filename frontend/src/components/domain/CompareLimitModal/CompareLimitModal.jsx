import { useTrip } from '../../../context/useTrip.js'
import { useToast } from '../../../context/useToast.js'
import Button from '../../common/Button/Button.jsx'
import Modal from '../../common/Modal/Modal.jsx'
import { formatVariantId } from '../../../utils/format.js'

function CompareLimitModal({ requestId, open, onClose, onCompare }) {
  const { toast } = useToast()
  const { getSelectedIds, getVariants, toggleCompare } = useTrip()

  const selectedIds = getSelectedIds(requestId)
  const selectedVariants = getVariants(requestId).filter((variant) =>
    selectedIds.includes(variant.id),
  )

  const handleRemove = (variant) => {
    toggleCompare(requestId, variant.id)
    toast(`Вариант ${formatVariantId(variant.id)} убран из сравнения`)
    onClose?.()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="В сравнении уже 3 варианта"
      subtitle="Для наглядного сравнения — не больше трёх"
      icon="columns"
      tone="warn"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Оставить как есть
          </Button>
          <Button onClick={onCompare}>Перейти к сравнению</Button>
        </>
      }
    >
      <p>Уберите один из вариантов, чтобы добавить новый.</p>
      <ul>
        {selectedVariants.map((variant) => (
          <li key={variant.id}>
            {formatVariantId(variant.id)} «{variant.title}»{' '}
            <Button variant="link" size="sm" onClick={() => handleRemove(variant)}>
              убрать
            </Button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

export default CompareLimitModal
