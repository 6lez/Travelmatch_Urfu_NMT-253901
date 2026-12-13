import { Link, useNavigate } from 'react-router-dom'
import styles from '../LoginPage/Auth.module.css'

export default function InvitePage() {
  const navigate = useNavigate()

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
          <h1 className={styles.title}>Приглашение в компанию</h1>
          <p className={styles.sub}>
            Вас добавили в рабочее пространство TravelMatch. Осталось подтвердить почту и задать
            пароль.
          </p>

          <div className={styles.invite}>
            <div className={styles.inviteLogo}>УМ</div>
            <div>
              <div className={styles.inviteTitle}>ООО «Уралмет»</div>
              <div className={styles.inviteSub}>Приглашение для сотрудника · действует 7 дней</div>
            </div>
          </div>

          <div className={styles.form}>
            <button className={styles.submit} type="button" onClick={() => navigate('/register')}>
              Перейти к регистрации
            </button>
            <Link
              className={`${styles.submit} ${styles.submitSecondary}`}
              to="/login"
              style={{ display: 'grid', placeItems: 'center' }}
            >
              У меня уже есть аккаунт
            </Link>
          </div>

          <p className={styles.legal}>
            Роль «Сотрудник» назначит администратор компании после подтверждения почты. Модуль
            email-приглашений появится вместе с расширением API приглашений на backend.
          </p>
        </div>
      </div>
    </div>
  )
}
