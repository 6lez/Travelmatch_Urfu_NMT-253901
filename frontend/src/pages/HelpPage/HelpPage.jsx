import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from '../../components/common/Icon/Icon.jsx'
import styles from './HelpPage.module.css'

const CARDS = [
  {
    icon: 'plus',
    title: 'Создать заявку',
    text: 'Направление, даты, участники и бюджет — четыре шага',
    to: '/requests/new',
  },
  {
    icon: 'columns',
    title: 'Сравнить варианты',
    text: 'До трёх вариантов по единым показателям',
    to: '/requests',
  },
  {
    icon: 'users',
    title: 'Роли и права',
    text: 'Кто что видит и кто согласовывает поездку',
    to: '/employees',
  },
  {
    icon: 'book',
    title: 'Справочник предложений',
    text: 'Направления, тарифы и даты действия цен',
    to: '/directory',
  },
]

const FAQ = [
  [
    'Как создать заявку на поездку?',
    'Раздел «Заявки» → «Новая заявка». Укажите направление, даты, число участников и бюджет на человека, затем «Найти варианты». Подбор идёт по справочнику предложений компании.',
  ],
  [
    'Почему вариант помечен «Выше бюджета»?',
    'Цена за человека больше указанного бюджета. Отклонение считается от бюджета заявки, а не от прайс-листа. Варианты дороже бюджета можно скрыть переключателем над выдачей.',
  ],
  [
    'Как считается цена?',
    'По прайс-листу компании: тарифы направления (трансфер, проживание, питание, экскурсии, вечерняя программа) × коэффициент сезона × наценка компании. Цена фиксируется в заявке на момент подбора — последующие изменения прайса её не двигают.',
  ],
  [
    'Кто видит мои заявки?',
    'Инициатор — только свои заявки. Тревел-менеджер — все заявки компании, справочники и отчёты. Согласующий — только заявки, отправленные ему на согласование.',
  ],
  [
    'Как изменить или отменить заявку?',
    'В карточке заявки — «Изменить параметры». Отмена доступна до подтверждения итогового варианта; после подтверждения изменения проводит тревел-менеджер, событие попадёт в историю.',
  ],
  [
    'Сервис не отвечает, данные потеряются?',
    'Нет. Экран покажет состояние ошибки с кнопкой «Повторить», введённые данные сохраняются локально и отправляются повторно. Если ошибка держится дольше 15 минут — напишите в поддержку.',
  ],
]

function HelpPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const visibleFaq = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return FAQ
    return FAQ.filter(([question, answer]) =>
      `${question} ${answer}`.toLowerCase().includes(needle),
    )
  }, [query])

  return (
    <div className="content__inner">
      <div className="page-head">
        <div className="breadcrumbs">
          <span>Ещё</span>
          <span className="breadcrumbs__sep">/</span>
          <span>Помощь</span>
        </div>
        <div className="page-head__row">
          <div>
            <h1 className="h1">Помощь</h1>
            <p className="page-head__sub">
              Короткие ответы на частые вопросы. Если ответа нет — напишите в поддержку, отвечаем в
              рабочее время.
            </p>
          </div>
        </div>
      </div>

      <div className="card card--pad" style={{ marginBottom: 16 }}>
        <div className="row" style={{ gap: 10 }}>
          <label className="search" style={{ maxWidth: 'none', flex: 1 }}>
            <Icon name="search" size="sm" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Например: как отменить заявку"
              aria-label="Поиск по справке"
            />
          </label>
          <span className={styles.searchHint}>⌘K — поиск по приложению</span>
        </div>
      </div>

      <div className={styles.grid}>
        {CARDS.map((card) => (
          <button
            type="button"
            key={card.title}
            className={styles.card}
            onClick={() => navigate(card.to)}
          >
            <span className={styles.cardIcon}>
              <Icon name={card.icon} />
            </span>
            <b>{card.title}</b>
            <span>{card.text}</span>
          </button>
        ))}
      </div>

      <div className={styles.columns}>
        <div className="card">
          <div className="card__head">
            <b>Частые вопросы</b>
            <span className="badge" style={{ marginLeft: 'auto' }}>
              {visibleFaq.length}
            </span>
          </div>
          <div className={styles.faqList}>
            {visibleFaq.length === 0 ? (
              <div className="muted" style={{ padding: '4px 0' }}>
                По запросу «{query}» ничего не нашлось. Попробуйте другую формулировку или напишите
                в поддержку.
              </div>
            ) : (
              visibleFaq.map(([question, answer], index) => (
                <details className={styles.faq} key={question} open={index === 0 && !query}>
                  <summary>{question}</summary>
                  <div className={styles.faqAnswer}>{answer}</div>
                </details>
              ))
            )}
          </div>
        </div>

        <div className={styles.aside}>
          <div className="card">
            <div className="card__head">
              <b>Поддержка</b>
              <span className="badge badge--ok" style={{ marginLeft: 'auto' }}>
                <span className="dot" />
                Все системы работают
              </span>
            </div>
            <div className="card__body">
              <p style={{ margin: '0 0 12px' }}>
                Пишите с рабочей почты — так мы быстрее найдём вашу компанию и заявку.
              </p>
              <dl className="kv">
                <dt>Почта</dt>
                <dd>
                  <a href="mailto:support@travelmatch.ru">support@travelmatch.ru</a>
                </dd>
                <dt>Ответ</dt>
                <dd>обычно в течение часа, пн–пт 9:00–18:00</dd>
                <dt>Срочно</dt>
                <dd>телефон тревел-менеджера компании</dd>
              </dl>
              <a
                className="btn btn--primary"
                style={{ marginTop: 14, display: 'inline-flex' }}
                href="mailto:support@travelmatch.ru?subject=Вопрос%20в%20поддержку%20TravelMatch"
              >
                <Icon name="chat" size="sm" />
                <span>Написать в поддержку</span>
              </a>
            </div>
          </div>

          <div className="card card--pad">
            <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <span className={styles.cardIcon} style={{ width: 34, height: 34 }}>
                <Icon name="info" />
              </span>
              <div>
                <b>Что нового</b>
                <p className="muted" style={{ margin: '6px 0 0' }}>
                  В версии 4.0: вход и регистрация, прайс-лист с наценкой компании, настройки
                  профиля и этот раздел помощи.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default HelpPage
