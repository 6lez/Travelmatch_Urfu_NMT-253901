import { Link } from 'react-router-dom'
import EmptyState from '../../common/EmptyState/EmptyState.jsx'
import styles from './HistoryTimeline.module.css'

const TONE_CLASS = {
  key: 'key',
  ok: 'ok',
}

function HistoryTimeline({ events = [], newestFirst = true, emptyAction, eventHref }) {
  if (!events.length) {
    return (
      <EmptyState
        icon="clock"
        title="Событий пока нет"
        description="История заполнится, когда вы запустите подбор и сохраните варианты."
        actions={emptyAction}
      />
    )
  }

  const ordered = newestFirst ? [...events].reverse() : events

  return (
    <ol className={styles.timeline}>
      {ordered.map((event) => (
        <li
          key={event.id}
          className={`${styles.event}${event.tone ? ` ${styles[TONE_CLASS[event.tone]] ?? ''}` : ''}`}
        >
          <span className={styles.time}>{event.time}</span>
          {eventHref ? (
            <Link to={eventHref(event)} className={styles.title}>
              {event.title}
            </Link>
          ) : (
            <p className={styles.title}>{event.title}</p>
          )}
          {event.actor && <p className={styles.actor}>{event.actor}</p>}
        </li>
      ))}
    </ol>
  )
}

export default HistoryTimeline
