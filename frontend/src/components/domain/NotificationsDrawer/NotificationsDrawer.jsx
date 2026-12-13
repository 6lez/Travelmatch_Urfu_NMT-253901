import Icon from '../../common/Icon/Icon.jsx'
import { useNotifications } from '../../../context/useNotifications.js'
import styles from './NotificationsDrawer.module.css'

function NotificationsDrawer() {
  const { items, open, close, markRead, markAllRead } = useNotifications()

  return (
    <>
      {open && (
        <div className={styles.backdrop} onClick={close} aria-hidden="true" />
      )}
      <aside
        className={`${styles.drawer}${open ? ` ${styles.open}` : ''}`}
        aria-label="Уведомления"
        aria-hidden={!open}
        inert={!open}
      >
        <div className={styles.head}>
          <b>Уведомления</b>
          <button
            type="button"
            className={styles.headAction}
            onClick={markAllRead}
            title="Отметить все прочитанными"
          >
            Прочитано
          </button>
          <button
            type="button"
            className={styles.close}
            onClick={close}
            aria-label="Закрыть уведомления"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>

        <div className={styles.body}>
          {items.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`${styles.item}${item.read ? '' : ` ${styles.unread}`}`}
              onClick={() => markRead(item.id)}
            >
              <span className={styles.itemIcon}>
                <Icon name={item.icon} size="sm" />
              </span>
              <span className={styles.itemText}>
                <b>{item.title}</b>
                <span>{item.meta}</span>
              </span>
              {!item.read && <span className={styles.dot} aria-label="Не прочитано" />}
            </button>
          ))}
          <div className={styles.note}>
            Уведомления появляются при сохранении вариантов, завершении подбора и напоминаниях о
            согласовании.
          </div>
        </div>
      </aside>
    </>
  )
}

export default NotificationsDrawer
