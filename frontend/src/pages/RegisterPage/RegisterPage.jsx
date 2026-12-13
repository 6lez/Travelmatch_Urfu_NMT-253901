import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import styles from '../LoginPage/Auth.module.css'

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim())
}

function passwordScore(password) {
  let score = 0
  if (password.length >= 12) score += 1
  if (/[A-ZА-Я]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  return score
}

export default function RegisterPage() {
  const { isAuthenticated, register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [surname, setSurname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [agree, setAgree] = useState(true)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const score = useMemo(() => passwordScore(password), [password])

  if (isAuthenticated) return <Navigate to="/requests" replace />

  function validate() {
    const next = {}
    if (!name.trim()) next.name = 'Укажите имя — так вас увидят в заявках'
    if (!surname.trim()) next.surname = 'Укажите фамилию'
    if (!email.trim()) next.email = 'Введите рабочую почту'
    else if (!isEmail(email)) next.email = 'Похоже, в адресе опечатка — проверьте домен после @'
    if (!password) next.password = 'Задайте пароль'
    else if (password.length < 12) next.password = 'Пароль короче 12 символов'
    if (!agree) next.agree = 'Нужно принять условия'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function onSubmit(e) {
    e.preventDefault()
    setFormError('')
    if (!validate()) return
    setSubmitting(true)
    const result = await register({
      name: name.trim(),
      surname: surname.trim(),
      email: email.trim(),
      password,
    })
    setSubmitting(false)

    if (!result.ok) {
      setFormError(result.error)
      return
    }
    navigate('/confirm', { state: { email: email.trim(), devLink: result.devLink || '' } })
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
          <div className={styles.tabs}>
            <Link className={styles.tab} to="/login">
              Вход
            </Link>
            <span className={`${styles.tab} ${styles.tabActive}`}>Регистрация</span>
          </div>

          <h1 className={styles.title}>Создание аккаунта</h1>
          <p className={styles.sub}>
            После регистрации подтвердите почту ссылкой из письма и дождитесь одобрения администратора
            компании.
          </p>

          {formError ? <div className={`${styles.alert} ${styles.alertErr}`}>{formError}</div> : null}

          <form className={styles.form} onSubmit={onSubmit} noValidate>
            <div className={styles.grid2}>
              <label className={styles.field}>
                <span className={styles.label}>Имя</span>
                <input
                  className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
                  type="text"
                  autoComplete="given-name"
                  placeholder="Иван"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                {errors.name ? <span className={styles.error}>{errors.name}</span> : null}
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Фамилия</span>
                <input
                  className={`${styles.input} ${errors.surname ? styles.inputError : ''}`}
                  type="text"
                  autoComplete="family-name"
                  placeholder="Петров"
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                />
                {errors.surname ? <span className={styles.error}>{errors.surname}</span> : null}
              </label>
            </div>

            <label className={styles.field}>
              <span className={styles.label}>Рабочая почта</span>
              <input
                className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
                type="email"
                autoComplete="email"
                placeholder="ivan.petrov@uralmet.ru"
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
              <div className={`${styles.strength} ${score ? styles[`strength${score}`] : ''}`}>
                <i />
                <i />
                <i />
              </div>
              <span className={styles.hint}>Минимум 12 символов, заглавная буква и цифра</span>
              {errors.password ? <span className={styles.error}>{errors.password}</span> : null}
            </label>

            <label className={styles.check}>
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>Принимаю условия и согласен на обработку данных</span>
            </label>
            {errors.agree ? <span className={styles.error}>{errors.agree}</span> : null}

            <button className={styles.submit} type="submit" disabled={submitting}>
              {submitting ? 'Создаём аккаунт…' : 'Создать аккаунт'}
            </button>
          </form>

          <p className={styles.footer}>
            Уже есть аккаунт?{' '}
            <Link className={styles.linkBtn} to="/login">
              Войти
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
