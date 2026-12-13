import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import styles from '../LoginPage/Auth.module.css'

export default function ResetPasswordPage() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 12) {
      setError('Новый пароль короче 12 символов')
      return
    }
    if (password !== repeat) {
      setError('Пароли не совпадают')
      return
    }
    setSubmitting(true)
    const result = await resetPassword({ token, newPassword: password })
    setSubmitting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    navigate('/login', { replace: true })
  }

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
          <div className={styles.badgeIc}>🔑</div>
          <h1 className={styles.title}>Новый пароль</h1>

          {!token ? (
            <>
              <p className={styles.sub}>
                В адресе нет токена восстановления. Откройте ссылку из письма целиком — она выглядит
                как <code>/reset-password?token=…</code>
              </p>
              <p className={styles.footer}>
                <Link className={styles.linkBtn} to="/forgot-password">
                  Выслать ссылку заново
                </Link>
              </p>
            </>
          ) : (
            <>
              <p className={styles.sub}>
                Придумайте новый пароль. После сохранения старые сессии на других устройствах будут
                завершены.
              </p>

              {error ? <div className={`${styles.alert} ${styles.alertErr}`}>{error}</div> : null}

              <form className={styles.form} onSubmit={onSubmit} noValidate>
                <label className={styles.field}>
                  <span className={styles.label}>Новый пароль</span>
                  <div className={styles.inputWrap}>
                    <input
                      className={`${styles.input} ${styles.inputPw}`}
                      type={showPw ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Не менее 12 символов"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className={styles.pwBtn}
                      onClick={() => setShowPw((v) => !v)}
                      aria-label="Показать пароль"
                    >
                      {showPw ? '◌' : '👁'}
                    </button>
                  </div>
                  <span className={styles.hint}>Минимум 12 символов, заглавная буква и цифра</span>
                </label>

                <label className={styles.field}>
                  <span className={styles.label}>Повторите пароль</span>
                  <input
                    className={styles.input}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Ещё раз"
                    value={repeat}
                    onChange={(e) => setRepeat(e.target.value)}
                  />
                </label>

                <button className={styles.submit} type="submit" disabled={submitting}>
                  {submitting ? 'Сохраняем…' : 'Сохранить пароль'}
                </button>
              </form>
            </>
          )}

          <p className={styles.footer}>
            <Link className={styles.linkBtn} to="/login">
              Вернуться ко входу
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
