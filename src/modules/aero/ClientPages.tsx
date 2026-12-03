import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { newId } from '../../core/ids'
import { db } from '../../db/database'
import type { AeroClient, AeroProperty } from '../../db/types'
import { Icon } from '../../components/Icon'
import { activeApps, createClient, createField, createProperty, fmtHa, parseHa, updateClient } from './aero'
import { ApplicationRow, Notice } from './ServicePages'
import { useAeroData, type AeroData } from './useAero'

type Msg = { kind: 'ok' | 'error'; text: string } | null

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Clientes do drone (produtores atendidos). Ficam só no Aeroagrícola. */
export function ClientesPage() {
  const d = useAeroData()
  const [q, setQ] = useState('')
  if (!d) return null
  const list = q.trim() ? d.clients.filter((c) => fold(`${c.name} ${c.city}`).includes(fold(q.trim()))) : d.clients
  const applied = new Map<string, number>()
  for (const a of activeApps(d.applications)) applied.set(a.clientId, (applied.get(a.clientId) ?? 0) + a.appliedCentiHa)
  return (
    <>
      <Link to="/clientes/novo" className="btn btn-gold btn-block" data-testid="client-new">
        <Icon name="plus" /> Cadastrar cliente
      </Link>
      {d.clients.length > 5 && (
        <div className="search-box">
          <Icon name="search" size={20} className="muted" />
          <input className="search-input" type="search" placeholder="Procurar cliente" aria-label="Procurar cliente" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      {list.length ? (
        <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {list.map((c) => {
            const props = d.properties.filter((p) => p.clientId === c.id)
            return (
              <Link key={c.id} to={`/clientes/${c.id}`} className="ae-row" data-testid="client-row">
                <div className="ae-row-body">
                  <div className="ae-row-title">{c.name}</div>
                  <div className="ae-row-detail">
                    {[c.city, props.length === 1 ? props[0].name : props.length ? `${props.length} propriedades` : 'Sem propriedade'].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div className="ae-row-side">{applied.get(c.id) ? fmtHa(applied.get(c.id)!) : ''}</div>
                <Icon name="chevronRight" size={20} />
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="card empty">
          <div className="status-icon">
            <Icon name="people" size={28} />
          </div>
          <p>{d.clients.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado ainda.'}</p>
        </div>
      )}
    </>
  )
}

export function ClientFormPage() {
  const { id } = useParams()
  const d = useAeroData()
  if (!d) return null
  const c = id ? d.client.get(id) : undefined
  if (id && !c) return <p className="muted">Cliente não encontrado.</p>
  return <ClientForm key={id ?? 'novo'} client={c} />
}

function ClientForm({ client }: { client?: AeroClient }) {
  const navigate = useNavigate()
  const [key] = useState(newId)
  const [f, setF] = useState({ name: client?.name ?? '', phone: client?.phone ?? '', city: client?.city ?? '', document: client?.document ?? '', notes: client?.notes ?? '' })
  const [msg, setMsg] = useState<Msg>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      if (client) {
        await updateClient(db, client.id, f)
        navigate(-1)
      } else {
        const c = await createClient(db, f, key)
        navigate(`/clientes/${c.id}`, { replace: true })
      }
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }
  return (
    <form onSubmit={submit} className="stack">
      <div className="card">
        <div className="field">
          <label className="label" htmlFor="cl-name">
            Nome do produtor
          </label>
          <input id="cl-name" className="input" value={f.name} onChange={set('name')} autoComplete="off" />
        </div>
        <div className="field">
          <label className="label" htmlFor="cl-phone">
            Telefone / WhatsApp
          </label>
          <input id="cl-phone" className="input" inputMode="tel" value={f.phone} onChange={set('phone')} />
        </div>
        <div className="field">
          <label className="label" htmlFor="cl-city">
            Cidade
          </label>
          <input id="cl-city" className="input" value={f.city} onChange={set('city')} />
        </div>
        <div className="field">
          <label className="label" htmlFor="cl-doc">
            CPF ou CNPJ (opcional)
          </label>
          <input id="cl-doc" className="input" inputMode="numeric" value={f.document} onChange={set('document')} />
        </div>
        <div className="field">
          <label className="label" htmlFor="cl-notes">
            Observação
          </label>
          <textarea id="cl-notes" className="input" rows={2} value={f.notes} onChange={set('notes')} />
        </div>
      </div>
      <Notice msg={msg} />
      <button type="submit" className="btn btn-gold btn-block">
        <Icon name="check" /> {client ? 'Salvar' : 'Cadastrar cliente'}
      </button>
    </form>
  )
}

/** Cliente: propriedades, talhões (com contorno) e histórico de aplicações. */
export function ClientPage() {
  const { id } = useParams()
  const d = useAeroData()
  if (!d) return null
  const c = id ? d.client.get(id) : undefined
  if (!c) return <p className="muted">Cliente não encontrado.</p>
  const props = d.properties.filter((p) => p.clientId === c.id)
  const apps = activeApps(d.applications)
    .filter((a) => a.clientId === c.id)
    .sort((a, b) => b.date.localeCompare(a.date))
  const total = apps.reduce((t, a) => t + a.appliedCentiHa, 0)
  return (
    <>
      <div className="card">
        <div className="ae-next-client" style={{ marginTop: 0 }} data-testid="client-name">
          {c.name}
        </div>
        <div className="ae-row-detail">{[c.phone, c.city, c.document].filter(Boolean).join(' · ') || 'Sem telefone e cidade'}</div>
        {c.notes && <p className="muted" style={{ marginTop: 8 }}>{c.notes}</p>}
        <div className="row" style={{ marginTop: 14 }}>
          <Link to={`/clientes/${c.id}/editar`} className="btn btn-outline" style={{ flex: 1 }}>
            <Icon name="edit" /> Editar
          </Link>
          <Link to={`/servicos/novo?cliente=${c.id}`} className="btn btn-gold" style={{ flex: 1 }}>
            <Icon name="calendar" /> Agendar
          </Link>
        </div>
      </div>

      <h2 className="section-title">Propriedades</h2>
      {props.map((p) => (
        <PropertyCard key={p.id} p={p} d={d} />
      ))}
      <AddProperty clientId={c.id} />

      <h2 className="section-title">Aplicações · {fmtHa(total)}</h2>
      {apps.length ? (
        <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {apps.slice(0, 20).map((a) => (
            <ApplicationRow key={a.id} a={a} d={d} />
          ))}
        </div>
      ) : (
        <p className="muted" style={{ textAlign: 'center' }}>
          Nenhuma aplicação para este cliente.
        </p>
      )}
    </>
  )
}

function PropertyCard({ p, d }: { p: AeroProperty; d: AeroData }) {
  const fields = d.fields.filter((f) => f.propertyId === p.id)
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState(newId)
  const [name, setName] = useState('')
  const [area, setArea] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  async function add(e: FormEvent) {
    e.preventDefault()
    const a = parseHa(area)
    if (Number.isNaN(a)) return setMsg({ kind: 'error', text: 'Área inválida. Use hectares, ex.: 24 ou 24,5.' })
    try {
      await createField(db, p.id, { name, areaCentiHa: a }, key)
      setName('')
      setArea('')
      setKey(newId())
      setOpen(false)
      setMsg(null)
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }
  return (
    <div className="card" data-testid="property-card">
      <div className="ae-row-title" style={{ fontSize: 18 }}>
        {p.name}
      </div>
      {p.city && <div className="ae-row-detail">{p.city}</div>}
      <div style={{ marginTop: 6 }}>
        {fields.map((f) => (
          <Link key={f.id} to={`/talhoes/${f.id}`} className="ae-row">
            <Icon name="polygon" size={20} />
            <div className="ae-row-body">
              <div className="ae-row-title">{f.name}</div>
              <div className="ae-row-detail">{f.ring ? 'Com contorno no mapa' : 'Sem contorno'}</div>
            </div>
            <div className="ae-row-side">{f.areaCentiHa ? fmtHa(f.areaCentiHa) : ''}</div>
            <Icon name="chevronRight" size={18} />
          </Link>
        ))}
        {!fields.length && <p className="muted" style={{ margin: '8px 0' }}>Nenhum talhão cadastrado.</p>}
      </div>
      {open ? (
        <form onSubmit={add} className="stack" style={{ marginTop: 10 }}>
          <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
            <div style={{ flex: 2 }}>
              <label className="label" htmlFor={`f-name-${p.id}`}>
                Talhão ou pasto
              </label>
              <input id={`f-name-${p.id}`} className="input" placeholder="Ex.: Pasto Sede" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div style={{ flex: 1 }}>
              <label className="label" htmlFor={`f-area-${p.id}`}>
                Área (ha)
              </label>
              <input id={`f-area-${p.id}`} className="input" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />
            </div>
          </div>
          <Notice msg={msg} />
          <button type="submit" className="btn btn-gold btn-block">
            <Icon name="check" /> Salvar talhão
          </button>
        </form>
      ) : (
        <button className="btn btn-outline btn-block" style={{ marginTop: 10 }} onClick={() => setOpen(true)}>
          <Icon name="plus" /> Adicionar talhão
        </button>
      )}
    </div>
  )
}

function AddProperty({ clientId }: { clientId: string }) {
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState(newId)
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  async function add(e: FormEvent) {
    e.preventDefault()
    try {
      await createProperty(db, clientId, { name, city }, key)
      setName('')
      setCity('')
      setKey(newId())
      setOpen(false)
      setMsg(null)
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }
  if (!open)
    return (
      <button className="btn btn-outline btn-block" onClick={() => setOpen(true)} data-testid="add-property">
        <Icon name="plus" /> Adicionar propriedade
      </button>
    )
  return (
    <form onSubmit={add} className="card stack">
      <div>
        <label className="label" htmlFor="pr-name">
          Nome da propriedade
        </label>
        <input id="pr-name" className="input" placeholder="Ex.: Fazenda Boa Vista" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="pr-city">
          Cidade / localização (opcional)
        </label>
        <input id="pr-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} />
      </div>
      <Notice msg={msg} />
      <button type="submit" className="btn btn-gold btn-block">
        <Icon name="check" /> Salvar propriedade
      </button>
    </form>
  )
}
