import { useEffect, useState } from 'react'
import { useTrip } from '../../../context/useTrip.js'
import Button from '../Button/Button.jsx'
import Icon from '../Icon/Icon.jsx'
import styles from './NetworkStatus.module.css'

function NetworkStatus() {
  const { errorInfo, refresh, loading } = useTrip()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [restored, setRestored] = useState(false)

  useEffect(() => {
    let timer

    const goOffline = () => {
      setOnline(false)
      setRestored(false)
    }

    const goOnline = () => {
      setOnline(true)
      setRestored(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setRestored(false), 3500)
    }

    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)

    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  if (!online) {
    return (
      <div className={`${styles.banner} ${styles.offline}`} role="alert">
        <Icon name="alert-circle" size="sm" />
        <span>
          Нет соединения с сетью. Данные останутся на экране — повторите действие после
          восстановления.
        </span>
      </div>
    )
  }

  if (restored) {
    return (
      <div className={`${styles.banner} ${styles.restored}`} role="status">
        <Icon name="check-circle" size="sm" />
        <span>Соединение восстановлено. Можно повторить последнее действие.</span>
      </div>
    )
  }

  if (errorInfo?.retryable) {
    return (
      <div className={`${styles.banner} ${styles.api}`} role="alert">
        <Icon name="alert-circle" size="sm" />
        <span className={styles.text}>
          <b>{errorInfo.title}.</b> {errorInfo.message}
        </span>
        <Button size="sm" variant="secondary" loading={loading} onClick={refresh}>
          Повторить загрузку
        </Button>
      </div>
    )
  }

  return null
}

export default NetworkStatus
