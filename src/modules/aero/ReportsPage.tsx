import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { todayLocal } from '../rebanho/herd'
import { addDays } from '../vendas/sales'
import { applicationsReport, fmtHa, formatDayBr } from './aero'
import { ApplicationRow } from './ServicePages'
import { useAeroData } from './useAero'

type Period = 'mes' | 'mes-passado' | 'ano' | 'personalizado'

function range(p: Period, from: string, to: string): [string, string] {
  const t = todayLocal()
  const monthStart = `${t.slice(0, 8)}01`
  if (p === 'mes') return [monthStart, t]
  if (p === 'mes-passado') {
    const end = addDays(monthStart, -1)
    return [`${end.slice(0, 8)}01`, end]
  }
  if (p === 'ano') return [`${t.slice(0, 4)}-01-01`, t]
  return from <= to ? [from, to] : [to, from]
}

/** Relatórios: aplicações realizadas e total de hectares EFETIVAMENTE aplicados, por cliente e período. */
export function AeroReportsPage() {
  const d = useAeroData()
  const [period, setPeriod] = useState<Period>('mes')
  const [from, setFrom] = useState(() => `${todayLocal().slice(0, 8)}01`)
  const [to, setTo] = useState(todayLocal)
  const [clientId, setClientId] = useState('')
  if (!d) return null
  const [a, b] = range(period, from, to)
  const r = applicationsReport(d.applications, a, b, clientId || null)
  const chips: { id: Period; label: string }[] = [
    { id: 'mes', label: 'Este mês' },
    { id: 'mes-passado', label: 'Mês passado' },
    { id: 'ano', label: 'Este ano' },
    { id: 'personalizado', label: 'Escolher datas' },
  ]
  return (
    <>
      <div className="chips chips-wrap">
        {chips.map((c) => (
          <button key={c.id} className={`chip${period === c.id ? ' active' : ''}`} onClick={() => setPeriod(c.id)} data-testid={`period-${c.id}`}>
            {c.label}
          </button>
        ))}
      </div>
      {period === 'personalizado' && (
        <div className="card row" style={{ gap: 10, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label className="label" htmlFor="rp-from">
              De
            </label>
            <input id="rp-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div style={{ flex: 1 }}>
            <label className="label" htmlFor="rp-to">
              Até
            </label>
            <input id="rp-to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}
      <div className="card">
        <label className="label" htmlFor="rp-client">
          Cliente
        </label>
        <select id="rp-client" className="input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">Todos os clientes</option>
          {d.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card" data-testid="report-total">
        <div className="ae-next-eyebrow">
          {formatDayBr(a)} a {formatDayBr(b)}
        </div>
        <div className="ae-big" style={{ marginTop: 6 }}>
          {fmtHa(r.totalCentiHa)}
        </div>
        <div className="ae-row-detail">
          aplicados em {r.count} {r.count === 1 ? 'aplicação' : 'aplicações'} (área efetivamente aplicada)
        </div>
      </div>

      {r.byClient.length > 0 && (
        <>
          <h2 className="section-title">Por cliente</h2>
          <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }} data-testid="report-by-client">
            {r.byClient.map((x) => (
              <div key={x.clientId} className="ae-row">
                <Icon name="user" size={20} />
                <div className="ae-row-body">
                  <div className="ae-row-title">{d.client.get(x.clientId)?.name ?? '—'}</div>
                  <div className="ae-row-detail">
                    {x.count} {x.count === 1 ? 'aplicação' : 'aplicações'}
                  </div>
                </div>
                <div className="ae-row-side">{fmtHa(x.centiHa)}</div>
              </div>
            ))}
          </div>
          <h2 className="section-title">Aplicações</h2>
          <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {r.list.map((x) => (
              <ApplicationRow key={x.id} a={x} d={d} />
            ))}
          </div>
        </>
      )}
      {r.count === 0 && (
        <p className="muted" style={{ textAlign: 'center' }}>
          Nenhuma aplicação neste período.
        </p>
      )}
    </>
  )
}
