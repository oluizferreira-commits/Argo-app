import type L from 'leaflet'
import { useMemo, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { db } from '../../db/database'
import type { AeroField } from '../../db/types'
import { Icon } from '../../components/Icon'
import { useOnline } from '../../hooks/useOnline'
import { bounds, RING_PROBLEM_TEXT, type Ring } from '../maps/geo'
import { MapCanvas } from '../maps/MapCanvas'
import { useRingEditor } from '../maps/useRingEditor'
import { fmtHa, haInput, parseHa, setFieldRing, updateField } from './aero'
import { FieldShape } from './FieldShape'
import { Notice } from './ServicePages'
import { useAeroData } from './useAero'

type Msg = { kind: 'ok' | 'error'; text: string } | null

/** Talhão/pasto atendido: nome, área e contorno real (desenhado sobre o satélite). */
export function FieldPage() {
  const { id } = useParams()
  const d = useAeroData()
  const [editing, setEditing] = useState(false)
  if (!d) return null
  const f = id ? d.field.get(id) : undefined
  if (!f) return <p className="muted">Talhão não encontrado.</p>
  if (editing) return <RingEditor field={f} onDone={() => setEditing(false)} />
  return (
    <>
      <p className="muted" style={{ margin: '0 4px' }}>
        {d.property.get(f.propertyId)?.name} · {d.client.get(f.clientId)?.name}
      </p>
      <FieldForm key={`${f.id}-${f.rev}`} f={f} />
      <h2 className="section-title">Contorno no mapa</h2>
      {f.ring ? (
        <div className="card">
          <FieldShape ring={f.ring} className="ae-shape" testId="field-shape" />
        </div>
      ) : (
        <p className="muted" style={{ margin: '0 4px' }}>
          Sem contorno. Desenhe o talhão sobre o satélite para ver a miniatura no Início e na agenda.
        </p>
      )}
      <button className="btn btn-outline btn-block" onClick={() => setEditing(true)} data-testid="draw-ring">
        <Icon name="polygon" /> {f.ring ? 'Ajustar contorno' : 'Desenhar contorno no mapa'}
      </button>
    </>
  )
}

function FieldForm({ f }: { f: AeroField }) {
  const [name, setName] = useState(f.name)
  const [area, setArea] = useState(haInput(f.areaCentiHa))
  const [msg, setMsg] = useState<Msg>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    const a = parseHa(area)
    if (Number.isNaN(a)) return setMsg({ kind: 'error', text: 'Área inválida.' })
    try {
      await updateField(db, f.id, { name, areaCentiHa: a, notes: f.notes })
      setMsg({ kind: 'ok', text: 'Talhão salvo.' })
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }
  return (
    <form onSubmit={submit} className="card stack">
      <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
        <div style={{ flex: 2 }}>
          <label className="label" htmlFor="fd-name">
            Nome
          </label>
          <input id="fd-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div style={{ flex: 1 }}>
          <label className="label" htmlFor="fd-area">
            Área (ha)
          </label>
          <input id="fd-area" className="input" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />
        </div>
      </div>
      <Notice msg={msg} />
      <button type="submit" className="btn btn-gold btn-block">
        <Icon name="check" /> Salvar
      </button>
    </form>
  )
}

function RingEditor({ field, onDone }: { field: AeroField; onDone: () => void }) {
  const online = useOnline()
  const [map, setMap] = useState<L.Map | null>(null)
  const initial = useMemo<Ring>(() => (field.ring ? field.ring.map(([x, y]) => [x, y]) : []), [field.ring])
  const targets = useMemo<Ring[]>(() => [], [])
  const ed = useRingEditor(map, { active: true, initial, targets, color: '#ffffff' })
  const [useArea, setUseArea] = useState(!field.areaCentiHa)
  const [msg, setMsg] = useState<Msg>(null)
  const start = useMemo(() => {
    const b = field.ring ? bounds([field.ring]) : null
    return b ? { center: [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2] as [number, number], zoom: 16 } : { center: [-14.5, -51] as [number, number], zoom: 4 }
  }, [field.ring])

  function ready(m: L.Map) {
    setMap(m)
    const b = field.ring ? bounds([field.ring]) : null
    if (b) m.fitBounds(b, { padding: [30, 30] })
  }

  function locate() {
    if (!map || !navigator.geolocation) return setMsg({ kind: 'error', text: 'Localização indisponível neste aparelho.' })
    navigator.geolocation.getCurrentPosition(
      (p) => map.setView([p.coords.latitude, p.coords.longitude], 17),
      () => setMsg({ kind: 'error', text: 'Não foi possível pegar a localização. Permita o acesso à localização para o ARGO.' }),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  async function save() {
    if (ed.problem) return setMsg({ kind: 'error', text: RING_PROBLEM_TEXT[ed.problem] })
    try {
      await setFieldRing(db, field.id, ed.ring.map(([x, y]) => [x, y]), useArea ? ed.centiHa : undefined)
      onDone()
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }

  return (
    <>
      {!online && (
        <div className="notice notice-warn">
          <Icon name="cloudOff" />
          <div>Sem internet o satélite não aparece. Desenhe quando tiver sinal.</div>
        </div>
      )}
      <p className="muted" style={{ margin: '0 4px' }}>
        Toque no mapa para marcar os cantos do talhão. Arraste um ponto para ajustar; “+” no meio de um lado cria ponto.
      </p>
      <MapCanvas base="satelite" center={start.center} zoom={start.zoom} onReady={ready} className="ae-map" testId="field-map" />
      <div className="card">
        <dl className="kv">
          <dt>Pontos</dt>
          <dd>{ed.ring.length}</dd>
          <dt>Área do contorno</dt>
          <dd data-testid="ring-area">{ed.centiHa ? fmtHa(ed.centiHa) : '—'}</dd>
        </dl>
        {ed.centiHa > 0 && (
          <label className="row" style={{ marginTop: 12, gap: 12, minHeight: 44 }}>
            <input type="checkbox" checked={useArea} onChange={(e) => setUseArea(e.target.checked)} style={{ width: 24, height: 24 }} />
            <span>Usar {fmtHa(ed.centiHa)} como área do talhão</span>
          </label>
        )}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn btn-outline" style={{ flex: 1 }} onClick={ed.undo} disabled={!ed.canUndo}>
          <Icon name="undo" /> Desfazer
        </button>
        <button className="btn btn-outline" style={{ flex: 1 }} onClick={ed.removeSelected} disabled={ed.selected === null}>
          <Icon name="trash" /> Ponto
        </button>
        <button className="btn btn-outline" style={{ flex: 1 }} onClick={locate}>
          <Icon name="crosshair" /> Onde estou
        </button>
      </div>
      <Notice msg={msg} />
      <button className="btn btn-gold btn-block" onClick={save} disabled={ed.ring.length < 3}>
        <Icon name="check" /> Salvar contorno
      </button>
      <button className="btn btn-outline btn-block" onClick={onDone}>
        Voltar sem salvar
      </button>
    </>
  )
}
