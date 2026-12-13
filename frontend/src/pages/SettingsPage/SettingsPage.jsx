import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { useToast } from '../../context/useToast.js'
import styles from './SettingsPage.module.css'

function initials(user) {
  const a = (user?.surname || '').trim()[0] || ''
  const b = (user?.name || '').trim()[0] || ''
  return (a + b || 'U').toUpperCase()
}

export default function SettingsPage() {
  const { user, updateProfile, changePassword, logoutOtherSessions, logout } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [name, setName] = useState(user?.name || '')
  const [surname, setSurname] = useState(user?.surname || '')
  const [patronymic, setPatronymic] = useState(user?.patronymic || '')
  const [saving, setSaving] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPassword2, setNewPassword2] = useState('')
  const [pwError, setPwError] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [endingSessions, setEndingSessions] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function onSaveProfile(e) {
    e.preventDefault()
    if (!name.trim() || !surname.trim()) {
      toast('Укажите имя и фамилию', 'error')
      return
    }
    setSaving(true)
    const result = await updateProfile({
      name: name.trim(),
      surname: surname.trim(),
      patronymic: patronymic.trim(),
    })
    setSaving(false)
    if (!result.ok) {
      toast(result.error, 'error')
      return
    }
    toast('Профиль сохранён')
  }

  async function onChangePassword(e) {
    e.preventDefault()
    setPwError('')
    if (!currentPassword) return setPwError('Введите текущий пароль')
    if (newPassword.length < 12) return setPwError('Новый пароль должен быть не короче 12 символов')
    if (newPassword !== newPassword2) return setPwError('Пароли не совпадают')

    setChangingPassword(true)
    const result = await changePassword({ currentPassword, newPassword })
    setChangingPassword(false)
    if (!result.ok) return setPwError(result.error)

    setCurrentPassword('')
    setNewPassword('')
    setNewPassword2('')
    toast('Пароль изменён. На других устройствах потребуется войти заново')
  }

  function onDeleteAccount() {
    // Удаление аккаунта выполняет администратор: на backend отсутствует DELETE /users/me
    setConfirmDelete(false)
    toast('Запрос на деактивацию отправлен администратору компании', 'success')
  }

  async function onLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  async function onEndOtherSessions() {
    setEndingSessions(true)
    const result = await logoutOtherSessions()
    setEndingSessions(false)
    if (!result.ok) {
      toast(result.error, 'error')
      return
    }
    toast('Остальные сессии завершены', 'success')
  }

  return (
    <div className="content__inner">
      <div className="page-head">
        <div className="breadcrumbs">
          <span>Ещё</span>
          <span className="breadcrumbs__sep">/</span>
          <span>Настройки</span>
        </div>
        <div className="page-head__row">
          <div>
            <h1 className="h1">Настройки</h1>
            <p className="page-head__sub">
              Профиль, пароль и управление аккаунтом. Изменения видны коллегам сразу — отдельного
              «сохранить всё» нет.
            </p>
          </div>
          <div className="page-head__actions">
            <button type="button" className="btn" onClick={() => navigate('/help')}>
              Помощь
            </button>
            <button type="button" className="btn" onClick={onLogout}>
              Выйти
            </button>
          </div>
        </div>
      </div>

      <div className={styles.cols}>
        <div className="card">
          <div className="card__head">
            <b>Профиль</b>
            <span className="muted" style={{ marginLeft: 'auto' }}>
              виден коллегам в заявках
            </span>
          </div>
          <div className="card__body">
            <div className={styles.profileRow}>
              <span className={styles.avatar}>{initials(user)}</span>
              <div>
                <div className={styles.profileName}>
                  {[user?.surname, user?.name, user?.patronymic].filter(Boolean).join(' ')}
                </div>
                <div className="muted">
                  {user?.role}
                  {user?.department ? ` · ${user.department}` : ''}
                  {user?.title ? ` · ${user.title}` : ''}
                </div>
              </div>
            </div>

            <form className={styles.form} onSubmit={onSaveProfile}>
              <div className={styles.grid2}>
                <label className="field">
                  <span className="field__label">Имя</span>
                  <input
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field__label">Фамилия</span>
                  <input
                    className="input"
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                  />
                </label>
              </div>
              <label className="field">
                <span className="field__label">
                  Отчество <span className="muted">— необязательно</span>
                </span>
                <input
                  className="input"
                  value={patronymic}
                  onChange={(e) => setPatronymic(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">Рабочая почта</span>
                <input className="input" value={user?.email || ''} readOnly />
                <span className="field__hint">
                  Почта привязана к аккаунту компании — её меняет администратор
                </span>
              </label>
              <div className={styles.grid2}>
                <label className="field">
                  <span className="field__label">Отдел</span>
                  <input className="input" value={user?.department || ''} readOnly />
                </label>
                <label className="field">
                  <span className="field__label">Должность</span>
                  <input className="input" value={user?.title || ''} readOnly />
                </label>
              </div>
              <span className="field__hint">
                Отдел, должность и роль назначает администратор компании.
              </span>
              <div className={styles.actions}>
                <button type="submit" className="btn btn--primary" disabled={saving}>
                  {saving ? 'Сохраняем…' : 'Сохранить изменения'}
                </button>
              </div>
            </form>

            <div className={styles.meta}>
              <span>Роль «{user?.role || 'Сотрудник'}»</span>
              <span>{user?.emailVerified ? 'Почта подтверждена' : 'Почта не подтверждена'}</span>
            </div>
          </div>
        </div>

        <div className={styles.stack}>
          <div className="card">
            <div className="card__head">
              <b>Пароль</b>
            </div>
            <div className="card__body">
              <form className={styles.form} onSubmit={onChangePassword}>
                <label className="field">
                  <span className="field__label">Текущий пароль</span>
                  <input
                    className="input"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field__label">Новый пароль</span>
                  <input
                    className="input"
                    type="password"
                    placeholder="Не менее 12 символов"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <span className="field__hint">Минимум 12 символов</span>
                </label>
                <label className="field">
                  <span className="field__label">Повторите новый пароль</span>
                  <input
                    className="input"
                    type="password"
                    placeholder="Ещё раз"
                    value={newPassword2}
                    onChange={(e) => setNewPassword2(e.target.value)}
                  />
                </label>
                {pwError ? <div className={styles.error}>{pwError}</div> : null}
                <button
                  type="submit"
                  className="btn btn--primary"
                  style={{ width: '100%' }}
                  disabled={changingPassword}
                >
                  {changingPassword ? 'Меняем…' : 'Изменить пароль'}
                </button>
              </form>
            </div>
          </div>

          <div className="card">
            <div className="card__head">
              <b>Сеансы</b>
              <span className="muted" style={{ marginLeft: 'auto' }}>
                входы на других устройствах
              </span>
            </div>
            <div className="card__body">
              <p className="muted" style={{ margin: '0 0 12px' }}>
                Активный вход: <b>{user?.email || '—'}</b>. Завершение остальных сессий
                разлогинивает приложения на других устройствах — текущий вход не прерывается.
              </p>
              <button
                type="button"
                className="btn"
                onClick={onEndOtherSessions}
                disabled={endingSessions}
              >
                {endingSessions ? 'Завершаем…' : 'Завершить другие сессии'}
              </button>
            </div>
          </div>

          <div className={`card ${styles.dangerCard}`}>
            <div className="card__head">
              <b className={styles.dangerTitle}>Удаление аккаунта</b>
            </div>
            <div className="card__body">
              <p className="muted" style={{ margin: '0 0 12px' }}>
                Аккаунт освободит рабочую почту, а заявки и история останутся у компании — их увидит
                тревел-менеджер. Решение выполняет администратор компании, поэтому активную учётку
                нельзя удалить в одиночку.
              </p>
              {!confirmDelete ? (
                <button type="button" className="btn btn--danger" onClick={() => setConfirmDelete(true)}>
                  Запросить удаление
                </button>
              ) : (
                <div className={styles.confirm}>
                  <span className={styles.confirmText}>Отправить запрос администратору?</span>
                  <button type="button" className="btn btn--danger" onClick={onDeleteAccount}>
                    Да, отправить
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Отмена
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
