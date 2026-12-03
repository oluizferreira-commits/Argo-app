import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { newId } from '../../core/ids'
import { db } from '../../db/database'
import type { AeroApplication, AeroService } from '../../db/types'
import { Icon } from '../../components/Icon'
import { todayLocal } from '../rebanho/herd'
import { addDays } from '../vendas/sales'
import { appliedFor, fmtHa, formatDayBr, haInput, isOverdue, parseHa, scheduleService, scheduled, setServiceStatus, updateService, whenLabel } from './aero'
import { FieldShape } from './FieldShape'
import { emptyTarget, toTargetInput } from './target'
import { TargetPicker } from './TargetPicker'
import { placeLabel, useAeroData, type AeroData } from './useAero'

type Msg = { kind: 'ok' | 'error'; text: string } | null

export function Notice({ msg }: { msg: Msg }) {
  if (!msg) return null
  return (
    <div className={`notice notice-${msg.kind}`} role="status">
      <Icon name={msg.kind === 'ok' ? 'check' : 'alert'} />
      <div>{msg.text}</div>
    </div>
  )
}

export function ServiceRow({ s, d }: { s: AeroService; d: AeroData }) {
  const area = s.plannedCentiHa ?? d.field.get(s.fieldId)?.areaCentiHa ?? null
  const done = appliedFor(s.id, d.applications)
  return (
    <Link to={`/servicos/${s.id}`} className="ae-row" data-testid="service-row">
      <div className="ae-row-body">
        <div className="ae-row-title">{placeLabel(d, s)}</div>
        <div className="ae-row-detail">
          {d.client.get(s.clientId)?.name} · {whenLabel(s.date, s.time)}
          {done > 0 && ` · aplicado ${fmtHa(done)}`}
        </div>
      </div>
      <div className="ae-row-side">
        {area ? fmtHa(area) : ''}
        {s.status === 'agendado' && isOverdue(s) && (
          <div>
            <span className="badge badge-warn">Atrasado</span>
          </div>
        )}
        {s.status === 'concluido' && (
          <div>
            <span className="badge badge-ok">Concluído</span>
          </div>
        )}
        {s.status === 'cancelado' && (
          <div>
            <span className="badge badge-neutral">Cancelado</span>
          </div>
        )}
      </div>
    </Link>
  )
}

export function ApplicationRow({ a, d }: { a: AeroApplication; d: AeroData }) {
  return (
    <Link to={`/aplicacoes/${a.id}`} className="ae-row" data-testid="application-row">
      <div className="ae-row-body">
        <div className="ae-row-title">{placeLabel(d, a)}</div>
        <div className="ae-row-detail">
          {formatDayBr(a.date)} · {d.client.get(a.clientId)?.name}
          {a.product && ` · ${a.product}`}
        </div>
      </div>
      <div className="ae-row-side">{fmtHa(a.appliedCentiHa)}</div>
    </Link>
  )
}

/** Aba Serviços: agendados e histórico dos realizados. */
export function ServicosPage() {
  const d = useAeroData()
  const [params, setParams] = useSearchParams()
  const tab = params.get('aba') === 'realizados' ? 'realizados' : 'agendados'
  if (!d) return null
  const open = scheduled(d.services)
  const done = d.applications.filter((a) => a.status === 'ativa').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  return (
    <>
      <div className="chips" role="tablist">
        <button className={`chip${tab === 'agendados' ? ' active' : ''}`} role="tab" aria-selected={tab === 'agendados'} onClick={() => setParams({}, { replace: true })} data-testid="tab-agendados">
          Agendados ({open.length})
        </button>
        <button className={`chip${tab === 'realizados' ? ' active' : ''}`} role="tab" aria-selected={tab === 'realizados'} onClick={() => setParams({ aba: 'realizados' }, { replace: true })} data-testid="tab-realizados">
          Realizados ({done.length})
        </button>
      </div>
      {tab === 'agendados' ? (
        <>
          <Link to="/servicos/novo" className="btn btn-gold btn-block">
            <Icon name="plus" /> Agendar serviço
          </Link>
          {open.length ? (
            <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
              {open.map((s) => (
                <ServiceRow key={s.id} s={s} d={d} />
              ))}
            </div>
          ) : (
            <p className="muted" style={{ textAlign: 'center' }}>
              Nenhum serviço agendado.
            </p>
          )}
        </>
      ) : (
        <>
          <Link to="/aplicacoes/nova" className="btn btn-gold btn-block">
            <Icon name="plus" /> Registrar aplicação
          </Link>
          {done.length ? (
            <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }} data-testid="history">
              {done.map((a) => (
                <ApplicationRow key={a.id} a={a} d={d} />
              ))}
            </div>
          ) : (
            <p className="muted" style={{ textAlign: 'center' }}>
              Nenhuma aplicação registrada.
            </p>
          )}
        </>
      )}
    </>
  )
}

/** Agenda: atendimentos marcados, por dia (atrasados primeiro). */
export function AgendaPage() {
  const d = useAeroData()
  if (!d) return null
  const today = todayLocal()
  const open = scheduled(d.services)
  const groups = new Map<string, AeroService[]>()
  for (const s of open) {
    const k = s.date < today ? 'Atrasados' : whenLabel(s.date, '00:00', today).replace(/, 00h$/, '')
    groups.set(k, [...(groups.get(k) ?? []), s])
  }
  return (
    <>
      <Link to="/servicos/novo" className="btn btn-gold btn-block" data-testid="agenda-new">
        <Icon name="plus" /> Agendar serviço
      </Link>
      {open.length === 0 && (
        <div className="card empty">
          <div className="status-icon">
            <Icon name="calendar" size={28} />
          </div>
          <p style={{ fontWeight: 700 }}>Nenhum serviço agendado</p>
        </div>
      )}
      {[...groups.entries()].map(([k, list]) => (
        <section key={k} className="stack">
          <h2 className="ae-day">{k}</h2>
          <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {list.map((s) => (
              <ServiceRow key={s.id} s={s} d={d} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

/** Agendar serviço (com cadastro de cliente/propriedade/talhão na hora, se precisar). */
export function ServiceFormPage() {
  const d = useAeroData()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [key] = useState(newId)
  const [target, setTarget] = useState(() => emptyTarget({ clientId: params.get('cliente') ?? '', propertyId: params.get('propriedade') ?? '', fieldId: params.get('talhao') ?? '' }))
  const [date, setDate] = useState(() => addDays(todayLocal(), 1))
  const [time, setTime] = useState('07:00')
  const [area, setArea] = useState('')
  const [product, setProduct] = useState('')
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  const [busy, setBusy] = useState(false)
  if (!d) return null
  const fieldArea = target.fieldId ? d.field.get(target.fieldId)?.areaCentiHa : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const t = toTargetInput(target)
    if (typeof t === 'string') return setMsg({ kind: 'error', text: t })
    const planned = parseHa(area)
    if (Number.isNaN(planned)) return setMsg({ kind: 'error', text: 'Área prevista inválida. Use hectares, ex.: 24 ou 24,5.' })
    setBusy(true)
    try {
      const s = await scheduleService(db, { ...t, date, time, plannedCentiHa: planned, product, notes }, key)
      navigate(`/servicos/${s.id}`, { replace: true, state: { saved: 'Serviço agendado.' } })
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <TargetPicker data={d} value={target} onChange={setTarget} />
      <div className="card">
        <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
          <div style={{ flex: 3 }}>
            <label className="label" htmlFor="sv-date">
              Dia
            </label>
            <input id="sv-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div style={{ flex: 2 }}>
            <label className="label" htmlFor="sv-time">
              Horário
            </label>
            <input id="sv-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} required />
          </div>
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label className="label" htmlFor="sv-area">
            Área prevista (ha)
          </label>
          <input id="sv-area" className="input" inputMode="decimal" placeholder={fieldArea ? `${haInput(fieldArea)} (área do talhão)` : 'Ex.: 24'} value={area} onChange={(e) => setArea(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="sv-product">
            Produto / serviço (opcional)
          </label>
          <input id="sv-product" className="input" placeholder="Ex.: herbicida, adubo foliar" value={product} onChange={(e) => setProduct(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="sv-notes">
            Observação (opcional)
          </label>
          <textarea id="sv-notes" className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <Notice msg={msg} />
      <button type="submit" className="btn btn-gold btn-block" disabled={busy}>
        <Icon name="check" /> Agendar serviço
      </button>
    </form>
  )
}

/** Remarcar / corrigir um serviço agendado. */
export function ServiceEditPage() {
  const { id } = useParams()
  const d = useAeroData()
  const s = d?.services.find((x) => x.id === id)
  if (!d) return null
  if (!s) return <p className="muted">Serviço não encontrado.</p>
  return <ServiceEditForm key={s.id} s={s} d={d} />
}

function ServiceEditForm({ s, d }: { s: AeroService; d: AeroData }) {
  const navigate = useNavigate()
  const [date, setDate] = useState(s.date)
  const [time, setTime] = useState(s.time)
  const [area, setArea] = useState(haInput(s.plannedCentiHa))
  const [product, setProduct] = useState(s.product)
  const [notes, setNotes] = useState(s.notes)
  const [msg, setMsg] = useState<Msg>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    const planned = parseHa(area)
    if (Number.isNaN(planned)) return setMsg({ kind: 'error', text: 'Área prevista inválida.' })
    try {
      await updateService(db, s.id, { date, time, plannedCentiHa: planned, product, notes })
      navigate(-1)
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }
  return (
    <form onSubmit={submit} className="stack">
      <p className="muted" style={{ margin: '0 4px' }}>
        {placeLabel(d, s)} · {d.client.get(s.clientId)?.name}
      </p>
      <div className="card">
        <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
          <div style={{ flex: 3 }}>
            <label className="label" htmlFor="se-date">
              Dia
            </label>
            <input id="se-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div style={{ flex: 2 }}>
            <label className="label" htmlFor="se-time">
              Horário
            </label>
            <input id="se-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label className="label" htmlFor="se-area">
            Área prevista (ha)
          </label>
          <input id="se-area" className="input" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="se-product">
            Produto / serviço
          </label>
          <input id="se-product" className="input" value={product} onChange={(e) => setProduct(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="se-notes">
            Observação
          </label>
          <textarea id="se-notes" className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
      <Notice msg={msg} />
      <button type="submit" className="btn btn-gold btn-block">
        <Icon name="check" /> Salvar
      </button>
    </form>
  )
}

/** Detalhes do serviço: onde, quando, quanto já foi aplicado e ações. */
export function ServicePage() {
  const { id } = useParams()
  const d = useAeroData()
  const { state } = useLocation() as { state?: { saved?: string } }
  const [msg, setMsg] = useState<Msg>(state?.saved ? { kind: 'ok', text: state.saved } : null)
  if (!d) return null
  const s = d.services.find((x) => x.id === id)
  if (!s) return <p className="muted">Serviço não encontrado.</p>
  const field = d.field.get(s.fieldId)
  const planned = s.plannedCentiHa ?? field?.areaCentiHa ?? null
  const apps = d.applications.filter((a) => a.serviceId === s.id && a.status === 'ativa')
  const applied = appliedFor(s.id, d.applications)

  async function status(next: 'agendado' | 'concluido' | 'cancelado') {
    let reason = ''
    if (next === 'cancelado') {
      reason = window.prompt('Motivo do cancelamento (ex.: chuva, cliente desmarcou):') ?? ''
      if (!reason.trim()) return
    }
    try {
      await setServiceStatus(db, s!.id, next, reason)
      setMsg({ kind: 'ok', text: next === 'concluido' ? 'Serviço concluído.' : next === 'cancelado' ? 'Serviço cancelado.' : 'Serviço reaberto na agenda.' })
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }

  return (
    <>
      <Notice msg={msg} />
      <div className={`ae-next${field?.ring ? '' : ' no-shape'}`} data-testid="service-detail">
        <div>
          <div className="ae-next-eyebrow">
            {s.status === 'agendado' ? (isOverdue(s) ? 'Atrasado' : 'Agendado') : s.status === 'concluido' ? 'Concluído' : 'Cancelado'}
          </div>
          <div className="ae-next-client">{d.property.get(s.propertyId)?.name}</div>
          <div className="ae-next-where">{[field?.name, planned ? fmtHa(planned) : null].filter(Boolean).join(' · ')}</div>
          <div className="ae-next-where">{d.client.get(s.clientId)?.name}</div>
          <div className="ae-next-when">
            <Icon name="calendar" size={22} /> {whenLabel(s.date, s.time)}
          </div>
        </div>
        {field?.ring && <FieldShape ring={field.ring} className="ae-shape" />}
      </div>

      <div className="card">
        <dl className="kv">
          <dt>Área prevista</dt>
          <dd>{planned ? fmtHa(planned) : '—'}</dd>
          <dt>Área aplicada</dt>
          <dd data-testid="service-applied">{fmtHa(applied)}</dd>
          {planned && applied < planned && (
            <>
              <dt>Falta aplicar</dt>
              <dd>{fmtHa(planned - applied)}</dd>
            </>
          )}
          {s.product && (
            <>
              <dt>Produto / serviço</dt>
              <dd>{s.product}</dd>
            </>
          )}
          {s.notes && (
            <>
              <dt>Observação</dt>
              <dd>{s.notes}</dd>
            </>
          )}
          {s.status === 'cancelado' && s.statusReason && (
            <>
              <dt>Motivo do cancelamento</dt>
              <dd>{s.statusReason}</dd>
            </>
          )}
        </dl>
      </div>

      {s.status === 'agendado' && (
        <>
          <Link to={`/aplicacoes/nova?servico=${s.id}`} className="ae-cta" data-testid="service-register">
            <Icon name="drone" size={30} />
            <span className="ae-cta-sep" />
            <span>Registrar aplicação</span>
            <Icon name="chevronRight" size={24} />
          </Link>
          <Link to={`/servicos/${s.id}/editar`} className="btn btn-outline btn-block">
            <Icon name="edit" /> Remarcar / corrigir
          </Link>
          <button className="btn btn-outline btn-block" onClick={() => status('concluido')}>
            <Icon name="check" /> Marcar como concluído
          </button>
          <button className="btn btn-danger btn-block" onClick={() => status('cancelado')}>
            <Icon name="close" /> Cancelar serviço
          </button>
        </>
      )}
      {s.status !== 'agendado' && (
        <button className="btn btn-outline btn-block" onClick={() => status('agendado')}>
          <Icon name="undo" /> Reabrir na agenda
        </button>
      )}

      {apps.length > 0 && (
        <>
          <h2 className="section-title">Aplicações deste serviço</h2>
          <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {apps.map((a) => (
              <ApplicationRow key={a.id} a={a} d={d} />
            ))}
          </div>
        </>
      )}
      {field && (
        <Link to={`/talhoes/${field.id}`} className="btn btn-outline btn-block">
          <Icon name="polygon" /> Talhão {field.ring ? '(ver contorno)' : '(desenhar contorno)'}
        </Link>
      )}
    </>
  )
}
