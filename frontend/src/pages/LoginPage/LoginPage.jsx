import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useToast } from '../../context/useToast.js'
import styles from './Auth.module.css'

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())
}

const HINTS = {
  EMAIL_NOT_VERIFIED: {
    text: 'Почта ещё не подтверждена. Откройте ссылку из письма — в dev-режиме она печатается в консоль backend.',
    action: 'Отправить ссылку повторно',
  },
  ACCOUNT_NOT_APPROVED: {
    text: 'Регистрация принята, но администратор компании ещё не подтвердил доступ. Обычно это занимает несколько минут.',
    action: null,
  },
  ACCOUNT_INACTIVE: {
    text: 'Учётная запись деактивирована. Доступ возвращает администратор компании.',
    action: null,
  },
  FORBIDDEN: {
    text: 'Недостаточно прав для входа в систему.',
    action: null,
  },
}

export default function LoginPage() {
  const { isAuthenticated, login, resendVerification } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname || '/requests'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [remember, setRemember] = useState(true)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [accountState, setAccountState] = useState(null)

  if (isAuthenticated) return <Navigate to={from} replace />

  function validate() {
    const next = {}
    if (!email.trim()) next.email = 'Введите рабочую почту'
    else if (!isEmail(email)) next.email = 'Введите адрес вида name@company.ru'
    if (!password) next.password = 'Введите пароль'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function onSubmit(e) {
    e.preventDefault()
    setFormError('')
    setAccountState(null)
    if (!validate()) return

    const result = await login({ email: email.trim(), password })
    if (result.ok) {
      navigate(from, { replace: true })
      return
    }

    if (result.code && HINTS[result.code]) {
      setAccountState(result.code)
      return
    }
    setFormError(result.error)
  }

  async function onResend() {
    const result = await resendVerification(email.trim())
    if (result.ok) toast('Если адрес зарегистрирован, ссылка отправлена ещё раз', 'success')
    else toast(result.error, 'error')
  }

  const hint = accountState ? HINTS[accountState] : null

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
          <div className={styles.tabs}>
            <span className={`${styles.tab} ${styles.tabActive}`}>Вход</span>
            <Link className={styles.tab} to="/register">
              Регистрация
            </Link>
          </div>

          <h1 className={styles.title}>Вход в TravelMatch</h1>
          <p className={styles.sub}>Используйте рабочую почту, на которую зарегистрирована компания.</p>

          {formError ? <div className={`${styles.alert} ${styles.alertErr}`}>{formError}</div> : null}
          {hint ? (
            <div className={`${styles.alert} ${styles.alertInfo}`} role="status">
              <div>{hint.text}</div>
              {hint.action ? (
                <button type="button" className={styles.linkBtn} onClick={onResend}>
                  {hint.action}
                </button>
              ) : null}
            </div>
          ) : null}

          <form className={styles.form} onSubmit={onSubmit} noValidate>
            <label className={styles.field}>
              <span className={styles.label}>Рабочая почта</span>
              <input
                className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
                type="email"
                autoComplete="username"
                placeholder="employee@travelmatch.test"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {errors.email ? <span className={styles.error}>{errors.email}</span> : null}
            </label>

            <label className={styles.field}>
              <span className={styles.label}>Пароль</span>
              <div className={styles.inputWrap}>
                <input
                  className={`${styles.input} ${styles.inputPw} ${errors.password ? styles.inputError : ''}`}
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Введите пароль"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.pwBtn}
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Скрыть пароль' : 'Показать пароль'}
                  title={showPw ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  {showPw ? '◌' : '👁'}
                </button>
              </div>
              {errors.password ? <span className={styles.error}>{errors.password}</span> : null}
            </label>

            <div className={styles.row}>
              <label className={styles.check}>
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span>Запомнить вход на этом устройстве</span>
              </label>
              <Link className={styles.linkBtn} to="/forgot-password">
                Забыли пароль?
              </Link>
            </div>

            <button className={styles.submit} type="submit">
              Войти
            </button>
          </form>

          <p className={styles.footer} style={{ textAlign: 'left', marginTop: 16 }}>
            Демо-доступы (создаются <code>python -m App.seed_auth</code>): admin@travelmatch.test,
            travel.manager@travelmatch.test, employee@travelmatch.test — пароль задаётся в
            <code> DEMO_USER_PASSWORD</code>.
          </p>

          <p className={styles.footer}>
            Нет аккаунта?{' '}
            <Link className={styles.linkBtn} to="/register">
              Зарегистрироваться
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
