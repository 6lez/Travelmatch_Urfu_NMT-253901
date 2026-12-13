import Icon from '../../common/Icon/Icon.jsx'
import { formatMoney, formatVariantId } from '../../../utils/format.js'

const TONES = new Set(['a', 'b', 'c', 'd'])

function BudgetBadge({ perPerson, budgetPerPerson }) {
  if (!budgetPerPerson) {
    return <span className="badge badge--brand">Бюджет не ограничен</span>
  }

  const delta = perPerson - budgetPerPerson

  if (delta <= 0) {
    return (
      <span className="badge badge--ok">
        <Icon name="check" size="sm" />В бюджете · запас {formatMoney(Math.abs(delta))}
      </span>
    )
  }

  const percent = ((delta / budgetPerPerson) * 100).toFixed(1).replace('.', ',')

  return (
    <span className="badge badge--err">
      Выше бюджета на {formatMoney(delta)} (+{percent} %)
    </span>
  )
}

function VariantCard({
  variant,
  peopleCount = 0,
  budgetPerPerson = 0,
  inCompare = false,
  saved = false,
  isSelected = false,
  onSelect,
  onSave,
  onOpen,
}) {
  const perPerson = variant.cost?.perPerson ?? 0
  const group = variant.cost?.group ?? perPerson * peopleCount
  const tone = TONES.has(variant.mediaTone) ? variant.mediaTone : 'a'
  const excursions = variant.excursions?.length
    ? variant.excursions.map((item) => item.title).join(', ')
    : '—'

  return (
    <article className={`offer${inCompare ? ' offer--selected' : ''}`}>
      <div className={`offer__top offer__top--${tone}`}>
        <span className="offer__fav" aria-hidden="true">
          ☆
        </span>
        <span className="offer__id">{formatVariantId(variant.id)}</span>
        <div className="offer__title">{variant.title}</div>
      </div>

      <div className="offer__body">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <BudgetBadge perPerson={perPerson} budgetPerPerson={budgetPerPerson} />
          {saved && (
            <span className="saved">
              <Icon name="check" size="sm" />В подборке
            </span>
          )}
          {isSelected && <span className="badge badge--brand">Итоговый вариант</span>}
        </div>

        <div className="offer__price">
          <b>{formatMoney(perPerson)}</b>
          <span>
            / чел · {formatMoney(group)} на группу
          </span>
        </div>

        <dl className="offer__comp">
          <dt>Трансфер</dt>
          <dd>{variant.transfer?.title ?? '—'}</dd>
          <dt>Проживание</dt>
          <dd>{variant.accommodation?.title ?? '—'}</dd>
          <dt>Питание</dt>
          <dd>{variant.meal?.title ?? '—'}</dd>
          <dt>Экскурсии</dt>
          <dd>{excursions}</dd>
          <dt>Вечер</dt>
          <dd>{variant.eveningProgram?.title ?? '—'}</dd>
        </dl>

        <div className="offer__actions">
          <button type="button" className="btn btn--sm" onClick={() => onOpen?.(variant.id)}>
            Подробнее
          </button>
          <button type="button" className="btn btn--sm" onClick={() => onSelect?.(variant.id)}>
            {inCompare ? 'Убрать из сравнения' : 'В сравнение'}
          </button>
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => onSave?.(variant.id)}
          >
            {saved ? 'Уже сохранён' : 'Сохранить'}
          </button>
        </div>
      </div>
    </article>
  )
}

export default VariantCard
