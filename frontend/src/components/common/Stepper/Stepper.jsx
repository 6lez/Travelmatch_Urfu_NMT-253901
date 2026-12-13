import Icon from '../Icon/Icon.jsx'
import styles from './Stepper.module.css'

function Stepper({ steps = [], current = 1 }) {
  return (
    <ol className={styles.stepper}>
      {steps.map((step, index) => {
        const number = index + 1
        const isDone = number < current
        const isCurrent = number === current
        const classes = [styles.item, isDone ? styles.done : '', isCurrent ? styles.current : '']
          .filter(Boolean)
          .join(' ')

        return (
          <li key={step} className={classes} aria-current={isCurrent ? 'step' : undefined}>
            <span className={styles.number}>
              {isDone ? <Icon name="check" size="sm" /> : number}
            </span>
            <span className={styles.text}>{step}</span>
            {number < steps.length && <span className={styles.line} aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )
}

export default Stepper
