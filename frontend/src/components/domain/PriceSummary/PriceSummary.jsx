import { formatMoney } from '../../../utils/format.js'
import styles from './PriceSummary.module.css'

function PriceSummary({
  perPerson,
  group,
  peopleCount = 0,
  budgetPerPerson,
  hint,
  className = '',
}) {
  const hasBudget = Number(budgetPerPerson) > 0
  const delta = hasBudget ? perPerson - budgetPerPerson : 0
  const percent = hasBudget ? Math.round((Math.abs(delta) / budgetPerPerson) * 100) : 0
  const groupTotal = group ?? perPerson * peopleCount
  const barWidth = hasBudget ? Math.min(100, Math.round((perPerson / budgetPerPerson) * 70)) : 0
  const barHint =
    hint ??
    (delta > 0
      ? 'Стоимость выше корпоративного лимита — выбор требует обоснования'
      : 'Стоимость в пределах корпоративного лимита')

  const deltaText =
    delta === 0
      ? '0 ₽'
      : `${delta > 0 ? '+' : '−'} ${formatMoney(Math.abs(delta))} (${delta > 0 ? '+' : '−'}${percent}%)`

  return (
    <div className={`${styles.summary}${className ? ` ${className}` : ''}`}>
      <div className={styles.row}>
        <span className={styles.label}>На человека</span>
        <b>{formatMoney(perPerson)}</b>
      </div>
      <div className={styles.row}>
        <span className={styles.label}>На группу{peopleCount ? `, ${peopleCount} чел.` : ''}</span>
        <b>{formatMoney(groupTotal)}</b>
      </div>

      {hasBudget && (
        <>
          <div className={styles.row}>
            <span className={styles.label}>Бюджет заявки, ₽/чел.</span>
            <b>{formatMoney(budgetPerPerson)}</b>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>Отклонение от бюджета</span>
            <b className={delta > 0 ? styles.over : styles.ok}>{deltaText}</b>
          </div>
          <div className={styles.bar} aria-hidden="true">
            <div
              className={`${styles.fill}${delta > 0 ? ` ${styles.fillOver}` : ''}`}
              style={{ width: `${barWidth}%` }}
            />
          </div>
          <p className={styles.hint}>{barHint}</p>
        </>
      )}
    </div>
  )
}

export default PriceSummary
