import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { newId } from '../../core/ids'
import { db } from '../../db/database'
import { Icon } from '../../components/Icon'
import { todayLocal } from '../rebanho/herd'
import { appliedFor, cancelApplication, fmtHa, formatDayBr, haInput, parseHa, recordApplication, scheduled, whenLabel } from './aero'
import { FieldShape } from './FieldShape'
import { Notice } from './ServicePages'
import { emptyTarget, toTargetInput } from './target'
import { TargetPicker } from './TargetPicker'
import { placeLabel, useAeroData } from './useAero'

type Msg = { kind: 'ok' | 'error'; text: string } | null

/**
 * Registrar aplicação: ligada a um serviço agendado ou atendimento feito na hora.
 * Grava no aparelho (funciona sem sinal); a chave do formulário impede lançamento duplicado.
 */
export function ApplicationFormPage() {
  const d = useAeroData()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [key] = useState(newId)
  const [serviceId, setServiceId] = useState(params.get('servico') ?? '')
  const [target, setTarget] = useState(() => emptyTarget())
  const [date, setDate] = useState(todayLocal)
  const [area, setArea] = useState('')
  const [product, setProduct] = useState('')
  const [notes, setNotes] = useState('')
  const [complete, setComplete] = useState(true)
  const [msg, setMsg] = useState<Msg>(null)
  const [busy, setBusy] = useState(false)
  if (!d) return null

  const open = scheduled(d.services)
  const service = serviceId ? d.services.find((s) => s.id === serviceId) : undefined
  const planned = service ? (service.plannedCentiHa ?? d.field.get(service.fieldId)?.areaCentiHa ?? null) : null
  const already = service ? appliedFor(service.id, d.applications) : 0
  const remaining = planned ? Math.max(0, planned - already) : 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const applied = parseHa(area)
    if (applied === null || Number.isNaN(applied)) return setMsg({ kind: 'error', text: 'Informe a área efetivamente aplicada (ha), ex.: 24 ou 18,5.' })
    let where = {}
    if (!service) {
      const t = toTargetInput(target)
      if (typeof t === 'string') return setMsg({ kind: 'error', text: t })
      where = t
    }
    setBusy(true)
    try {
      const a = await recordApplication(db, { ...where, serviceId: service?.id ?? null, date, appliedCentiHa: applied, product, notes, completeService: complete }, key)
      navigate(`/aplicacoes/${a.id}`, { replace: true, state: { saved: true } })
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <div className="card">
        <label className="label" htmlFor="ap-service">
          Serviço
        </label>
        <select id="ap-service" className="input" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
          <option value="">Atendimento feito na hora (sem agendamento)</option>
          {open.map((s) => (
            <option key={s.id} value={s.id}>
              {whenLabel(s.date, s.time)} · {d.client.get(s.clientId)?.name} · {placeLabel(d, s)}
            </option>
          ))}
          {service && service.status !== 'agendado' && <option value={service.id}>{placeLabel(d, service)} (concluído)</option>}
        </select>
        {service && (
          <div className="row" style={{ marginTop: 14, alignItems: 'stretch' }} data-testid="ap-service-info">
            <div style={{ flex: 1 }}>
              <div className="ae-row-title">{placeLabel(d, service)}</div>
              <div className="ae-row-detail">{d.client.get(service.clientId)?.name}</div>
              <div className="ae-row-detail">
                Previsto {planned ? fmtHa(planned) : '—'}
                {already > 0 && ` · já aplicado ${fmtHa(already)}`}
              </div>
            </div>
            {d.field.get(service.fieldId)?.ring && <FieldShape ring={d.field.get(service.fieldId)!.ring!} className="ae-shape" />}
          </div>
        )}
      </div>

      {!service && <TargetPicker data={d} value={target} onChange={setTarget} />}

      <div className="card">
        <div className="field">
          <label className="label" htmlFor="ap-date">
            Data da aplicação
          </label>
          <input id="ap-date" type="date" className="input" value={date} max={todayLocal()} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="ap-area">
            Área efetivamente aplicada (ha)
          </label>
          <input id="ap-area" className="input" inputMode="decimal" placeholder="Ex.: 18,5" value={area} onChange={(e) => setArea(e.target.value)} />
          {service && remaining > 0 && (
            <div className="chips" style={{ marginTop: 8 }}>
              <button type="button" className="chip" onClick={() => setArea(haInput(remaining))} data-testid="ap-use-remaining">
                Usar o que falta: {fmtHa(remaining)}
              </button>
            </div>
          )}
        </div>
        <div className="field">
          <label className="label" htmlFor="ap-product">
            Produto / serviço (opcional)
          </label>
          <input id="ap-product" className="input" placeholder={service?.product || 'Ex.: herbicida'} value={product} onChange={(e) => setProduct(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="ap-notes">
            Observação (opcional)
          </label>
          <textarea id="ap-notes" className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {service && service.status === 'agendado' && (
          <label className="row" style={{ marginTop: 14, gap: 12, minHeight: 44 }}>
            <input type="checkbox" checked={complete} onChange={(e) => setComplete(e.target.checked)} style={{ width: 24, height: 24 }} data-testid="ap-complete" />
            <span>Serviço terminado (sai da agenda). Desmarque se ficou parte para outro dia.</span>
          </label>
        )}
      </div>
      <Notice msg={msg} />
      <button type="submit" className="btn btn-gold btn-block" disabled={busy} data-testid="ap-save">
        <Icon name="check" /> Salvar aplicação
      </button>
      <p className="muted" style={{ fontSize: 14, textAlign: 'center' }}>
        Fica salvo no aparelho, mesmo sem sinal.
      </p>
    </form>
  )
}

export function ApplicationPage() {
  const { id } = useParams()
  const d = useAeroData()
  const { state } = useLocation() as { state?: { saved?: boolean } }
  const [msg, setMsg] = useState<Msg>(state?.saved ? { kind: 'ok', text: 'Aplicação registrada.' } : null)
  if (!d) return null
  const a = d.applications.find((x) => x.id === id)
  if (!a) return <p className="muted">Aplicação não encontrada.</p>
  const field = d.field.get(a.fieldId)

  async function cancel() {
    const reason = window.prompt('Motivo do cancelamento deste lançamento:') ?? ''
    if (!reason.trim()) return
    try {
      await cancelApplication(db, a!.id, reason)
      setMsg({ kind: 'ok', text: 'Lançamento cancelado. Ele não entra mais nos relatórios.' })
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }

  return (
    <>
      <Notice msg={msg} />
      <div className={`ae-next${field?.ring ? '' : ' no-shape'}`} data-testid="application-detail">
        <div>
          <div className="ae-next-eyebrow">{a.status === 'cancelada' ? 'Aplicação cancelada' : 'Aplicação realizada'}</div>
          <div className="ae-next-client">{d.property.get(a.propertyId)?.name}</div>
          <div className="ae-next-where">{field?.name}</div>
          <div className="ae-next-where">{d.client.get(a.clientId)?.name}</div>
          <div className="ae-next-when">
            <Icon name="calendar" size={22} /> {formatDayBr(a.date)}
          </div>
        </div>
        {field?.ring && <FieldShape ring={field.ring} className="ae-shape" />}
      </div>
      <div className="card">
        <dl className="kv">
          <dt>Área aplicada</dt>
          <dd data-testid="application-area">{fmtHa(a.appliedCentiHa)}</dd>
          {a.product && (
            <>
              <dt>Produto / serviço</dt>
              <dd>{a.product}</dd>
            </>
          )}
          {a.notes && (
            <>
              <dt>Observação</dt>
              <dd>{a.notes}</dd>
            </>
          )}
          <dt>Origem</dt>
          <dd>{a.serviceId ? 'Serviço agendado' : 'Feito na hora'}</dd>
          {a.status === 'cancelada' && (
            <>
              <dt>Motivo do cancelamento</dt>
              <dd>{a.cancelReason}</dd>
            </>
          )}
        </dl>
      </div>
      {a.serviceId && (
        <Link to={`/servicos/${a.serviceId}`} className="btn btn-outline btn-block">
          <Icon name="calendar" /> Ver o serviço
        </Link>
      )}
      <Link to="/" className="btn btn-gold btn-block">
        <Icon name="home" /> Voltar ao início
      </Link>
      {a.status === 'ativa' && (
        <button className="btn btn-danger btn-block" onClick={cancel}>
          <Icon name="undo" /> Cancelar lançamento
        </button>
      )}
    </>
  )
}
