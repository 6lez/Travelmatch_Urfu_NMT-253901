import { formatDayMonth } from '../../../utils/format.js'
import styles from './ItineraryList.module.css'

function ItineraryList({ days = [] }) {
  return (
    <ol className={styles.days}>
      {days.map((day) => (
        <li key={day.dayIndex} className={styles.day}>
          <div className={styles.marker}>
            <span className={styles.number}>День {day.dayIndex}</span>
            {day.date && <span className={styles.date}>{formatDayMonth(day.date)}</span>}
          </div>
          <div className={styles.content}>
            {day.text && <p className={styles.text}>{day.text}</p>}
            {!day.text && day.title && <p className={styles.text}>{day.title}</p>}
            {day.items?.length > 0 && (
              <ul className={styles.items}>
                {day.items.map((item) => (
                  <li key={`${day.dayIndex}-${item.time}-${item.title}`}>
                    {item.time && <span className={styles.time}>{item.time}</span>}
                    {item.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

export default ItineraryList
