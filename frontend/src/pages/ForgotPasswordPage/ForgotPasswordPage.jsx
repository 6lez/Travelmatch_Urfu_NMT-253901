import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import styles from '../LoginPage/Auth.module.css'

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())
}

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    if (!email.trim() || !isEmail(email)) {
      setError('Введите адрес вида name@company.ru')
      return
    }
    setError('')
    setSubmitting(true)
    const result = await requestPasswordReset({ email: email.trim() })
    setSubmitting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setSent(true)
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
          {!sent ? (
            <>
              <h1 className={styles.title}>Восстановление пароля</h1>
              <p className={styles.sub}>
                Укажите рабочую почту — пришлём одноразовую ссылку для создания нового пароля.
                Ссылка действует 30 минут.
              </p>

              <form className={styles.form} onSubmit={onSubmit} noValidate>
                <label className={styles.field}>
                  <span className={styles.label}>Рабочая почта</span>
                  <input
                    className={`${styles.input} ${error ? styles.inputError : ''}`}
                    type="email"
                    autoComplete="email"
                    placeholder="employee@travelmatch.test"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  {error ? <span className={styles.error}>{error}</span> : null}
                </label>

                <button className={styles.submit} type="submit" disabled={submitting}>
                  {submitting ? 'Отправляем…' : 'Отправить ссылку'}
                </button>
              </form>

              <p className={styles.footer}>
                <Link className={styles.linkBtn} to="/login">
                  Вернуться ко входу
                </Link>
              </p>
              <p className={styles.legal}>
                Ответ сервера всегда одинаковый, чтобы не раскрывать, какие адреса зарегистрированы.
              </p>
            </>
          ) : (
            <>
              <div className={`${styles.badgeIc} ${styles.badgeIcOk}`}>✓</div>
              <h1 className={styles.title}>Проверьте почту</h1>
              <p className={styles.sub}>
                Если адрес зарегистрирован, ссылка для смены пароля уже отправлена на <b>{email}</b>.
              </p>
              <div className={`${styles.alert} ${styles.alertInfo}`}>
                <div>
                  <b>Dev-режим:</b> письма не отправляются — ссылка печатается в консоль backend
                  строкой <code> DEV_EMAIL_LINK http://localhost:5173/reset-password?token=…</code>.
                </div>
              </div>
              <div className={styles.form}>
                <button
                  className={`${styles.submit} ${styles.submitSecondary}`}
                  type="button"
                  onClick={() => setSent(false)}
                >
                  Отправить ещё раз
                </button>
              </div>
              <p className={styles.footer}>
                <Link className={styles.linkBtn} to="/login">
                  Вернуться ко входу
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
