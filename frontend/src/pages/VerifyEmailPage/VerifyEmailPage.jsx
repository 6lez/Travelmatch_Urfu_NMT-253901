import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import styles from '../LoginPage/Auth.module.css'

export default function VerifyEmailPage() {
  const { verifyEmail } = useAuth()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const [state, setState] = useState(token ? 'working' : 'missing')
  const [error, setError] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (!token || started.current) return
    started.current = true

    verifyEmail(token).then((result) => {
      if (result.ok) setState('ok')
      else {
        setState('error')
        setError(result.error)
      }
    })
  }, [token, verifyEmail])

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>TM</div>
          <div>
            Travel<span>Match</span>
          </div>
        </div>

        <div className={styles.card}>
          {state === 'working' ? (
            <>
              <div className={styles.badgeIc}>@</div>
              <h1 className={styles.title}>Подтверждаем почту…</h1>
              <p className={styles.sub}>Одну секунду — проверяем одноразовую ссылку.</p>
            </>
          ) : null}

          {state === 'ok' ? (
            <>
              <div className={`${styles.badgeIc} ${styles.badgeIcOk}`}>✓</div>
              <h1 className={styles.title}>Почта подтверждена</h1>
              <p className={styles.sub}>
                Осталось дождаться одобрения администратора компании — после этого можно войти.
              </p>
              <div className={styles.form}>
                <Link className={styles.linkBtn} to="/login">
                  Перейти ко входу
                </Link>
              </div>
            </>
          ) : null}

          {state === 'missing' || state === 'error' ? (
            <>
              <div className={`${styles.badgeIc} ${styles.badgeIcOk}`} style={{ background: '#fdeeed', color: '#8e2620' }}>
                !
              </div>
              <h1 className={styles.title}>Ссылка не подошла</h1>
              <p className={styles.sub}>
                {state === 'missing'
                  ? 'В адресе нет токена подтверждения. Откройте ссылку из письма целиком — она выглядит как /verify-email?token=…'
                  : error}
              </p>
              <p className={styles.sub}>
                Ссылка одноразовая и живёт 24 часа. Запросите новую на экране входа или в письме
                регистрации.
              </p>
              <div className={styles.form}>
                <Link className={`${styles.submit}`} to="/login">
                  Вернуться ко входу
                </Link>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
