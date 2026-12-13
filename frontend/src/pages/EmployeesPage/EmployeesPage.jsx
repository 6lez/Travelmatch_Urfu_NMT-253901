import { useCallback, useEffect, useMemo, useState } from 'react'
import { adminApi } from '../../api/adminApi.js'
import { useToast } from '../../context/useToast.js'
import Button from '../../components/common/Button/Button.jsx'
import Card from '../../components/common/Card/Card.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import Modal from '../../components/common/Modal/Modal.jsx'
import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import { ROLES } from '../../data/dictionaries.js'
import { formatApiError } from '../../utils/apiErrors.js'
import { downloadXlsxTable } from '../../utils/export.js'
import { getInitials } from '../../utils/format.js'

// Вкладки-роли экрана S10: список сотрудников фильтруется по роли.
const ROLE_TABS = [
  { id: 'ALL', label: 'Все' },
  { id: 'EMPLOYEE', label: 'Инициаторы' },
  { id: 'MANAGER', label: 'Согласующие' },
  { id: 'TRAVEL_MANAGER', label: 'Тревел-менеджеры' },
  { id: 'ADMIN', label: 'Администраторы' },
]

const STATUS_LABEL = {
  active: 'Активен',
  pending: 'Ждёт одобрения',
  blocked: 'Заблокирован',
}

const STATUS_BADGE = {
  active: 'badge badge--ok',
  pending: 'badge badge--warn',
  blocked: 'badge',
}

const ACCESS = [
  { role: 'EMPLOYEE', requests: 'свои', collections: 'свои', analytics: '—' },
  { role: 'MANAGER', requests: 'отдел', collections: 'отдел', analytics: 'отдел' },
  { role: 'TRAVEL_MANAGER', requests: 'все', collections: 'все', analytics: 'все' },
  { role: 'ADMIN', requests: 'все', collections: 'все', analytics: 'все' },
]

// DTO /admin/users → строка интерфейса.
function toPerson(raw) {
  const fullName =
    [raw.last_name, raw.first_name, raw.middle_name].filter(Boolean).join(' ') || raw.email
  const status = !raw.is_active ? 'blocked' : !raw.is_approved ? 'pending' : 'active'

  return {
    id: Number(raw.id),
    fullName,
    email: raw.email,
    role: raw.role,
    department: raw.department || '—',
    position: raw.position || '',
    isActive: Boolean(raw.is_active),
    isApproved: Boolean(raw.is_approved),
    status,
  }
}

function EmployeesPage() {
  const { toast } = useToast()

  const [people, setPeople] = useState([])
  const [pending, setPending] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [roleTab, setRoleTab] = useState('ALL')
  const [approvalOpen, setApprovalOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [all, waiting] = await Promise.all([
        adminApi.listUsers({ limit: 100 }),
        adminApi.listPending(),
      ])
      setPeople((Array.isArray(all) ? all : []).map(toPerson))
      setPending((Array.isArray(waiting) ? waiting : []).map(toPerson))
    } catch (error) {
      setLoadError(formatApiError(error))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      try {
        const [all, waiting] = await Promise.all([
          adminApi.listUsers({ limit: 100 }),
          adminApi.listPending(),
        ])
        if (cancelled) return
        setPeople((Array.isArray(all) ? all : []).map(toPerson))
        setPending((Array.isArray(waiting) ? waiting : []).map(toPerson))
      } catch (error) {
        if (!cancelled) setLoadError(formatApiError(error))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const runAction = async (person, action, successText) => {
    setBusyId(person.id)
    try {
      await action()
      await loadData()
      toast(successText, 'success')
      return true
    } catch (error) {
      toast(formatApiError(error), 'error')
      return false
    } finally {
      setBusyId(null)
    }
  }

  const approve = (person) =>
    runAction(
      person,
      () => adminApi.setApproval(person.id, true),
      `${person.fullName} одобрен(а) — сотрудник может войти`,
    )

  const changeRole = (person, role) =>
    runAction(person, () => adminApi.setRole(person.id, role), 'Роль обновлена')

  const toggleBlock = (person) => {
    const nextActive = !person.isActive
    return runAction(
      person,
      () => adminApi.setStatus(person.id, nextActive),
      nextActive ? `${person.fullName} снова активен(на)` : `${person.fullName} заблокирован(а)`,
    )
  }

  const visiblePeople = useMemo(
    () =>
      roleTab === 'ALL'
        ? people
        : people.filter((person) => person.role === roleTab),
    [people, roleTab],
  )

  const counts = useMemo(
    () => ({
      active: people.filter((person) => person.status === 'active').length,
      pending: people.filter((person) => person.status === 'pending').length,
      blocked: people.filter((person) => person.status === 'blocked').length,
    }),
    [people],
  )

  const exportList = () => {
    downloadXlsxTable('travelmatch-employees', 'Сотрудники', [
      ['Сотрудник', 'Почта', 'Роль', 'Отдел', 'Статус'],
      ...visiblePeople.map((person) => [
        person.fullName,
        person.email,
        ROLES[person.role] ?? person.role,
        person.department,
        STATUS_LABEL[person.status],
      ]),
    ])
    toast('Список сотрудников выгружен в XLSX', 'success')
  }

  const copyInviteLink = async () => {
    const link = `${window.location.origin}/register`
    try {
      await navigator.clipboard.writeText(link)
      toast('Ссылка на регистрацию скопирована', 'success')
    } catch {
      toast(`Ссылка на регистрацию: ${link}`, 'success')
    }
  }

  const renderApproveButton = (person, { block = false } = {}) => (
    <Button
      size="sm"
      icon="check"
      block={block}
      loading={busyId === person.id}
      disabled={busyId === person.id}
      onClick={() => approve(person)}
    >
      Одобрить
    </Button>
  )

  if (loading && people.length === 0) {
    return (
      <PageLoading
        title="Загружаем сотрудников"
        description="Список пользователей и заявки на регистрацию получаем из FastAPI."
      />
    )
  }

  return (
    <section>
      <PageHeader
        breadcrumbs={[{ label: 'Данные', to: '/employees' }, { label: 'Сотрудники и роли' }]}
        title="Сотрудники и роли"
        subtitle="Кто создаёт заявки, подбирает варианты и согласовывает поездки. Роль определяет доступ к разделам."
        actions={
          <>
            {pending.length > 0 && (
              <Button icon="check" onClick={() => setApprovalOpen(true)}>
                Одобрить · {pending.length}
              </Button>
            )}
            <Button variant="secondary" icon="download" onClick={exportList}>
              Экспорт
            </Button>
            <Button variant="secondary" icon="users" onClick={() => setInviteOpen(true)}>
              Пригласить сотрудника
            </Button>
          </>
        }
      />

      {loadError && (
        <div className="alert alert--err" style={{ marginBottom: 16 }}>
          <Icon name="alert" size="sm" />
          <div style={{ flex: 1 }}>
            <b>Не удалось загрузить сотрудников.</b> {loadError}
          </div>
          <Button size="sm" variant="secondary" loading={loading} onClick={loadData}>
            Повторить
          </Button>
        </div>
      )}

      {pending.length > 0 && (
        <div className="alert alert--warn" style={{ marginBottom: 16 }}>
          <Icon name="users" size="sm" />
          <div style={{ flex: 1 }}>
            <b>
              {pending.length}{' '}
              {pending.length === 1 ? 'сотрудник ожидает' : 'сотрудников ожидают'} одобрения.
            </b>{' '}
            Они уже зарегистрировались, но не могут войти, пока администратор не подтвердит
            учётную запись.
          </div>
          <Button size="sm" onClick={() => setApprovalOpen(true)}>
            Открыть заявки
          </Button>
        </div>
      )}

      <div className="kpi" style={{ marginBottom: 16 }}>
        <div className="kpi__c">
          <div className="kpi__v">{people.length}</div>
          <div className="kpi__l">сотрудников в подразделении</div>
        </div>
        <div className="kpi__c">
          <div className="kpi__v">{counts.active}</div>
          <div className="kpi__l">активных</div>
        </div>
        <div className="kpi__c">
          <div className="kpi__v">{counts.pending}</div>
          <div className="kpi__l">ждут одобрения</div>
        </div>
        <div className="kpi__c">
          <div className="kpi__v">{Object.keys(ROLES).length}</div>
          <div className="kpi__l">роли</div>
        </div>
      </div>

      <div className="pill-tabs" style={{ marginBottom: 14 }}>
        {ROLE_TABS.map((tabItem) => (
          <button
            type="button"
            key={tabItem.id}
            className={roleTab === tabItem.id ? 'is-on' : ''}
            onClick={() => setRoleTab(tabItem.id)}
          >
            {tabItem.label} ·{' '}
            {tabItem.id === 'ALL'
              ? people.length
              : people.filter((person) => person.role === tabItem.id).length}
          </button>
        ))}
      </div>

      <div className="cols cols--2">
        <Card flush title="Команда" subtitle="Роль и доступ можно изменить прямо в таблице.">
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Сотрудник</th>
                  <th>Роль</th>
                  <th>Статус</th>
                  <th aria-label="Действия" />
                </tr>
              </thead>
              <tbody>
                {visiblePeople.length === 0 && (
                  <tr>
                    <td colSpan={4} className="muted" style={{ padding: '14px' }}>
                      В этой роли пока нет сотрудников.
                    </td>
                  </tr>
                )}
                {visiblePeople.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap' }}>
                        <span
                          style={{
                            display: 'grid',
                            placeItems: 'center',
                            width: 30,
                            height: 30,
                            borderRadius: '50%',
                            background: 'var(--tm-brand-100)',
                            color: 'var(--tm-brand)',
                            fontSize: 11,
                            fontWeight: 600,
                            flex: '0 0 auto',
                          }}
                        >
                          {getInitials(person.fullName)}
                        </span>
                        <div>
                          <div style={{ fontWeight: 600 }}>{person.fullName}</div>
                          <div className="muted">{person.email}</div>
                          {person.department !== '—' && (
                            <div className="muted">{person.department}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <select
                        className="input"
                        style={{ height: 32, minWidth: 150 }}
                        value={person.role}
                        disabled={busyId === person.id}
                        onChange={(event) => changeRole(person, event.target.value)}
                        aria-label={`Роль ${person.fullName}`}
                      >
                        {Object.entries(ROLES).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span className={STATUS_BADGE[person.status]}>
                        <span className="dot" />
                        {STATUS_LABEL[person.status]}
                      </span>
                    </td>
                    <td className="tar">
                      {!person.isApproved ? (
                        renderApproveButton(person)
                      ) : (
                        <Button
                          size="sm"
                          variant={person.isActive ? 'ghost' : 'secondary'}
                          icon={person.isActive ? 'lock' : 'refresh'}
                          loading={busyId === person.id}
                          disabled={busyId === person.id}
                          onClick={() => toggleBlock(person)}
                        >
                          {person.isActive ? 'Блокировать' : 'Разблокировать'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card title="Доступ по ролям">
            <div style={{ overflowX: 'auto' }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Роль</th>
                    <th>Заявки</th>
                    <th>Подборки</th>
                    <th>Аналитика</th>
                  </tr>
                </thead>
                <tbody>
                  {ACCESS.map((row) => (
                    <tr key={row.role}>
                      <td style={{ fontWeight: 600 }}>{ROLES[row.role]}</td>
                      <td>{row.requests}</td>
                      <td>{row.collections}</td>
                      <td>{row.analytics}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="alert alert--info">
            <Icon name="info" size="sm" />
            <div>
              <b>Заявки на регистрацию.</b> Новый сотрудник появляется здесь после регистрации.
              Пока администратор не нажмёт «Одобрить», вход в систему недоступен.
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={approvalOpen}
        onClose={() => setApprovalOpen(false)}
        title="Заявки на регистрацию"
        subtitle="Подтвердите учётные записи сотрудников, которые уже зарегистрировались."
        icon="users"
      >
        {pending.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            Новых заявок нет. Все сотрудники подтверждены.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {pending.map((person) => (
              <div
                key={person.id}
                className="row--between"
                style={{
                  gap: 12,
                  padding: '12px 14px',
                  border: '1px solid var(--tm-border)',
                  borderRadius: 12,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{person.fullName}</div>
                  <div className="muted">{person.email}</div>
                  <div className="muted">
                    {person.department}
                    {person.position ? ` · ${person.position}` : ''}
                  </div>
                </div>
                {renderApproveButton(person)}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Пригласить сотрудника"
        subtitle="Отправьте сотруднику ссылку на регистрацию. После регистрации он появится в заявках на одобрение."
        icon="users"
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>
              Закрыть
            </Button>
            <Button icon="doc" onClick={copyInviteLink}>
              Скопировать ссылку
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Ссылка на регистрацию: <code>{`${window.location.origin}/register`}</code>
        </p>
        <div className="alert alert--info mt12">
          <Icon name="info" size="sm" />
          <div>
            Отправка писем пока не подключена: сотрудник регистрируется сам, после чего
            администратор одобряет учётную запись в этом разделе.
          </div>
        </div>
      </Modal>
    </section>
  )
}

export default EmployeesPage
