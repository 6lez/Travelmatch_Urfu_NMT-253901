import Button from '../../common/Button/Button.jsx'
import Modal from '../../common/Modal/Modal.jsx'
import { formatMoney, formatVariantId } from '../../../utils/format.js'

function ChooseVariantModal({ open, currentVariant, nextVariant, onClose, onConfirm }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Заменить выбранный вариант?"
      subtitle="Сейчас в заявке выбран другой вариант"
      icon="alert"
      tone="warn"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button onClick={onConfirm}>Заменить вариант</Button>
        </>
      }
    >
      <p>
        Текущий выбор: <b>{currentVariant ? formatVariantId(currentVariant.id) : '—'}</b>
        {currentVariant ? ` «${currentVariant.title}»` : ''}.
        <br />
        Новый выбор: <b>{nextVariant ? formatVariantId(nextVariant.id) : '—'}</b>
        {nextVariant ? ` «${nextVariant.title}»` : ''}.
      </p>
      <ul>
        <li>Параметры и стоимость нового варианта будут зафиксированы в заявке.</li>
        <li>Прежний выбор останется в истории изменений.</li>
        <li>Сохранённые варианты не удаляются.</li>
      </ul>
      {nextVariant && (
        <p>
          Стоимость нового варианта: <b>{formatMoney(nextVariant.cost?.perPerson)}</b> на человека.
        </p>
      )}
    </Modal>
  )
}

export default ChooseVariantModal
