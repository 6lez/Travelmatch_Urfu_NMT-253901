import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTrip } from '../../context/useTrip.js'
import ApiErrorNotice from '../../components/common/ApiErrorNotice/ApiErrorNotice.jsx'
import Button from '../../components/common/Button/Button.jsx'

import PageHeader from '../../components/common/PageHeader/PageHeader.jsx'
import PageLoading from '../../components/common/PageLoading/PageLoading.jsx'
import Icon from '../../components/common/Icon/Icon.jsx'
import { formatMoney, formatRequestId, formatVariantId } from '../../utils/format.js'

function AnalyticsPage() {
  const navigate = useNavigate()
  const { requests, loading, errorInfo, getVariants } = useTrip()
  const [selectedRequestId, setSelectedRequestId] = useState(null)

  if (loading && !requests.length) {
    return (
      <PageLoading
        title="Считаем аналитику"
        description="Собираем данные по заявкам и вариантам."
      />
    )
  }

  const requestStats = requests.map((request) => {
    const variants = getVariants(request.id)
    const prices = variants.map((variant) => variant.cost?.perPerson ?? 0)
    const min = prices.length ? Math.min(...prices) : 0
    const max = prices.length ? Math.max(...prices) : 0
    const avg = prices.length
      ? Math.round(prices.reduce((sum, price) => sum + price, 0) / prices.length)
      : 0
    const inBudget = variants.filter((variant) => !variant.isOverBudget).length
    const totalPotential = prices.length ? Math.max(0, (request.budgetPerPerson - min) * request.peopleCount) : 0
    const spread = prices.length ? max - min : 0
    return { request, variants, prices, min, max, avg, inBudget, totalPotential, spread }
  })

  const withVariants = requestStats.filter((item) => item.variants.length > 0)
  const focus =
    requestStats.find((item) => item.request.id === Number(selectedRequestId)) ??
    withVariants[0] ??
    null

  const variants = focus?.variants ?? []
  const ids = variants.map((v) => formatVariantId(v.id))
  const bestPriceIdx = variants.length
    ? variants.reduce((best, v, i, arr) => ((v.cost?.perPerson ?? Infinity) < (arr[best].cost?.perPerson ?? Infinity) ? i : best), 0)
    : -1

  const rows = focus
    ? [
        {
          m: 'Стоимость на человека',
          u: '₽ / чел.',
          v: variants.map((v) => v.cost?.perPerson ?? 0),
          best: bestPriceIdx,
          price: true,
          min: focus.min,
          max: focus.max,
        },
        {
          m: 'Стоимость на группу',
          u: `₽ / ${focus.request.peopleCount} чел.`,
          v: variants.map((v) => v.cost?.group ?? (v.cost?.perPerson ?? 0) * focus.request.peopleCount),
          best: bestPriceIdx,
          group: true,
        },
        {
          m: 'Отклонение от бюджета',
          u: '₽ / чел.',
          v: variants.map((v) => (v.cost?.perPerson ?? 0) - (focus.request.budgetPerPerson ?? 0)),
          best: bestPriceIdx,
          delta: true,
        },
        { m: 'Тип трансфера', u: 'категория', v: variants.map((v) => v.transfer?.type ?? '—'), best: -1 },
        { m: 'Проживание', u: 'объект', v: variants.map((v) => v.accommodation?.title ?? '—'), best: -1 },
        { m: 'Питание', u: 'тип', v: variants.map((v) => v.meal?.title ?? '—'), best: -1 },
        { m: 'Экскурсии', u: 'шт.', v: variants.map((v) => String(v.excursions?.length ?? 0)), best: -1 },
        { m: 'Вечерняя программа', u: 'есть / нет', v: variants.map((v) => (v.eveningProgram?.title ? 'Есть' : '—')), best: -1 },
        { m: 'Длительность', u: 'дни', v: variants.map((v) => v.duration ?? '—'), best: -1 },
        { m: 'Комфорт', u: 'уровень', v: variants.map((v) => v.comfort ?? '—'), best: -1 },
      ]
    : []

  return (
    <section>
      <PageHeader
        breadcrumbs={[{ label: 'Работа', to: '/requests' }, { label: 'Аналитика' }]}
        title="Сравнение вариантов"
        subtitle={
          focus ? (
            <>
              Заявка {formatRequestId(focus.request.id)} · {focus.request.destinationCityName} · {focus.request.peopleCount} человек · бюджет{' '}
              <span style={{ whiteSpace: 'nowrap' }}>{formatMoney(focus.request.budgetPerPerson)} ₽ / чел.</span> Единицы измерения указаны у каждого показателя.
            </>
          ) : (
            'Однородные показатели по выбранной заявке: стоимость, состав и отклонение от бюджета.'
          )
        }
        actions={
          focus ? (
            <>
              <Button variant="secondary" icon="calendar" onClick={() => {}}>
                {formatRequestId(focus.request.id)}
              </Button>
              <Button variant="secondary" icon="download" onClick={() => window.print()}>
                Экспорт XLSX
              </Button>
              <Button icon="columns" onClick={() => navigate(`/requests/${focus.request.id}/compare`)}>
                Открыть сравнение
              </Button>
            </>
          ) : (
            <Button variant="secondary" icon="grid" onClick={() => navigate('/requests')}>К заявкам</Button>
          )
        }
      />

      <ApiErrorNotice title="Не удалось загрузить аналитику" />

      {!focus || withVariants.length === 0 ? (
        !errorInfo && (
          <>
            <div className="card card--pad">
              <div className="empty" style={{ padding: '56px 12px' }}>
                <div className="empty__ic"><Icon name="chart" /></div>
                <h3>Нет данных для сравнения</h3>
                <p>По заявке подбор ещё не выполнялся или сохранено меньше двух вариантов. Сравнивать нечего: нужен минимум два варианта с заполненными обязательными компонентами.</p>
                <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
                  <Button icon="search" onClick={() => navigate('/requests')}>Перейти к подбору</Button>
                  <Button variant="secondary" onClick={() => navigate('/collections')}>Открыть подборки</Button>
                </div>
              </div>
            </div>
            <div className="alert alert--info" style={{ marginTop: 14 }}>
              <Icon name="info" size="sm" />
              <div>Показатели появляются автоматически, когда в предложении заполнены все пять обязательных компонентов: трансфер, проживание, питание, экскурсии и вечерняя программа.</div>
            </div>
          </>
        )
      ) : (
        <>
          {withVariants.length > 1 && (
            <div className="field" style={{ marginBottom: 16, maxWidth: 360 }}>
              <label className="field__label" htmlFor="analytics-request">Заявка</label>
              <select
                id="analytics-request"
                className="input"
                value={focus.request.id}
                onChange={(event) => setSelectedRequestId(Number(event.target.value))}
              >
                {withVariants.map((item) => (
                  <option key={item.request.id} value={item.request.id}>
                    {formatRequestId(item.request.id)} · {item.request.destinationCityName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="kpi" style={{ marginBottom: 16 }}>
            <div className="kpi__c"><div className="kpi__v">{formatMoney(focus.request.budgetPerPerson)} ₽</div><div className="kpi__l">бюджет на человека</div></div>
            <div className="kpi__c"><div className="kpi__v">{focus.inBudget} из {focus.variants.length}</div><div className="kpi__l">вариантов в бюджете</div></div>
            <div className="kpi__c"><div className="kpi__v">{formatMoney(focus.totalPotential)} ₽</div><div className="kpi__l">экономия на группе к бюджету</div></div>
            <div className="kpi__c"><div className="kpi__v">{formatMoney(focus.spread)} ₽</div><div className="kpi__l">разброс цен, ₽ / чел.</div></div>
          </div>

          <div className="card">
            <div className="card__head" style={{ gap: 8 }}>
              <h2 className="h2">Показатели сравнения</h2>
              <span className="badge">{rows.length} показателей</span>
              <span className="muted" style={{ marginLeft: 'auto' }}>Лучшее значение в строке выделено</span>
            </div>
            <div className="card__body" style={{ overflowX: 'auto' }}>
              <table className="tbl tbl--sticky">
                <thead>
                  <tr>
                    <th style={{ width: 210 }}>Показатель</th>
                    {ids.map((id, i) => (
                      <th key={id}>
                        {id}
                        {i === bestPriceIdx ? <div className="badge badge--ok" style={{ marginTop: 6 }}>Лучшая цена</div> : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.m}>
                      <td>
                        <b>{a.m}</b>
                        <div className="muted" style={{ fontSize: 11.5 }}>{a.u}</div>
                      </td>
                      {a.v.map((val, k) => {
                        const best = a.best === k
                        let inner
                        if (a.price) {
                          const pct = a.max === a.min ? 100 : Math.round(((val - a.min) / (a.max - a.min)) * 100)
                          inner = (
                            <>
                              <div style={{ fontWeight: best ? 700 : 600 }}>{formatMoney(val)} ₽</div>
                              <div className="bar" style={{ marginTop: 5 }}>
                                <div className="bar__fill" style={{ width: `${Math.max(12, pct)}%` }} />
                              </div>
                            </>
                          )
                        } else if (a.group) {
                          inner = `${formatMoney(val)} ₽`
                        } else if (a.delta) {
                          const n = Number(val)
                          inner = <span style={{ color: n <= 0 ? 'var(--tm-ok)' : 'var(--tm-err)' }}>{n > 0 ? '+' : ''}{formatMoney(n)} ₽</span>
                        } else {
                          inner = String(val)
                        }
                        return (
                          <td key={k} style={best ? { background: '#F2FBF7' } : undefined}>
                            {best && (a.price || a.group || a.delta) ? <span className="best">{inner}</span> : inner}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="row--between" style={{ padding: '12px 14px', borderTop: '1px solid var(--tm-border)' }}>
                <span className="muted">Прочерк «—» — данные не переданы в предложении. Стоимость считается на группу {focus.request.peopleCount} человек.</span>
                <button type="button" className="btn btn--sm" onClick={() => navigate(`/requests/${focus.request.id}/variants`)}>
                  <Icon name="search" size="sm" /> Изменить подбор
                </button>
              </div>
            </div>
          </div>

          <div className="alert alert--info" style={{ marginTop: 14 }}>
            <Icon name="info" size="sm" />
            <div>Сравнение показывает только однородные показатели. Свободные описания («комфортный отель», «удобное время») в аналитику не попадают — иначе варианты нельзя сопоставить.</div>
          </div>
        </>
      )}
    </section>
  )
}

export default AnalyticsPage
