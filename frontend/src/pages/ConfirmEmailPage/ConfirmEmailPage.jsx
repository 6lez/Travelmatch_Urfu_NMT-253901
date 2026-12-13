import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useToast } from '../../context/useToast.js'
import styles from '../LoginPage/Auth.module.css'

// Ссылка подтверждения из письма/лога: принимаем и полный URL, и строку лога, и «голый» токен.
function extractToken(value) {
  const raw = String(value).trim()
  if (!raw) return ''
  const urlMatch = raw.match(/https?:\/\/\S+/)
  if (urlMatch) {
    try {
      return new URL(urlMatch[0]).searchParams.get('token') || ''
    } catch {
      return ''
    }
  }
  return /^[A-Za-z0-9_-]{20,}$/.test(raw) ? raw : ''
}

export default function ConfirmEmailPage() {
  const { isAuthenticated, resendVerification } = useAuth()
  const { toast } = useToast()
  const location = useLocation()
  const navigate = useNavigate()
  const email = location.state?.email || ''

  const [seconds, setSeconds] = useState(59)
  const [sending, setSending] = useState(false)
  // Backend в dev-режиме может вернуть ссылку сразу — тогда поле уже заполнено.
  const [devInput, setDevInput] = useState(location.state?.devLink || '')

  useEffect(() => {
    if (seconds <= 0) return undefined
    const timer = setTimeout(() => setSeconds((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [seconds])

  if (isAuthenticated) return <Navigate to="/requests" replace />

  async function onResend() {
    if (seconds > 0 || sending) return
    if (!email) {
      toast('Укажите почту на экране входа, чтобы выслать ссылку повторно', 'error')
      return
    }
    setSending(true)
    const result = await resendVerification(email)
    setSending(false)
    if (result.ok) {
      setSeconds(59)
      if (result.devLink) setDevInput(result.devLink)
      toast('Ссылка отправлена ещё раз', 'success')
    } else {
      toast(result.error, 'error')
    }
  }

  function onOpenDevLink(e) {
    e.preventDefault()
    const token = extractToken(devInput)
    if (!token) {
      toast('Вставьте ссылку вида http://localhost:5173/verify-email?token=…', 'error')
      return
    }
    navigate(`/verify-email?token=${encodeURIComponent(token)}`)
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
          <div className={`${styles.badgeIc}`}>@</div>
          <h1 className={styles.title}>Проверьте почту</h1>
          <p className={styles.sub}>
            Мы отправили одноразовую ссылку для подтверждения на{' '}
            <b>{email || 'вашу рабочую почту'}</b>. Ссылка действует 24 часа.
          </p>

          <div className={`${styles.alert} ${styles.alertInfo}`}>
            <div>
              <b>Dev-режим:</b> письма не отправляются, ссылка подтверждения печатается в консоли
              backend и дублируется в файл <code>travelmatch.log</code> в корне backend-проекта,
              строка <code>DEV_EMAIL_LINK http://localhost:5173/verify-email?token=…</code>.
              Скопируйте ссылку и вставьте её ниже — подтверждение пройдёт автоматически.
            </div>
          </div>

          <form className={styles.form} onSubmit={onOpenDevLink}>
            <label className={styles.field}>
              <span className={styles.label}>Ссылка подтверждения из лога</span>
              <input
                className={styles.input}
                type="text"
                value={devInput}
                onChange={(e) => setDevInput(e.target.value)}
                placeholder="http://localhost:5173/verify-email?token=…"
              />
            </label>
            <button type="submit" className={styles.submit}>
              Подтвердить почту
            </button>
          </form>

          <div className={styles.form}>
            <button
              type="button"
              className={`${styles.submit} ${styles.submitSecondary}`}
              onClick={onResend}
              disabled={seconds > 0 || sending}
            >
              {seconds > 0
                ? `Отправить ссылку снова через 0:${String(seconds).padStart(2, '0')}`
                : sending
                  ? 'Отправляем…'
                  : 'Отправить ссылку снова'}
            </button>
            <Link className={styles.linkBtn} to="/verify-email">
              Перейти на страницу подтверждения
            </Link>
          </div>

          <p className={styles.footer}>
            <Link className={styles.linkBtn} to="/login">
              Вернуться ко входу
            </Link>
          </p>

          <p className={styles.legal}>
            Следующий шаг — одобрение администратора компании: после подтверждения почты вход откроется,
            как только аккаунт подтвердят.
          </p>
        </div>
      </div>
    </div>
  )
}
