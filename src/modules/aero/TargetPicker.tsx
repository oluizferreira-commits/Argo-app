import { NEW, type TargetState } from './target'
import type { AeroData } from './useAero'

export function TargetPicker({ data, value, onChange }: { data: AeroData; value: TargetState; onChange: (v: TargetState) => void }) {
  const set = (patch: Partial<TargetState>) => onChange({ ...value, ...patch })
  const props = data.properties.filter((p) => p.clientId === value.clientId)
  const propId = value.clientId === NEW ? NEW : value.propertyId
  const fields = data.fields.filter((f) => f.propertyId === propId)
  const fieldId = propId === NEW ? NEW : value.fieldId

  function pickClient(id: string) {
    const ps = data.properties.filter((p) => p.clientId === id)
    const onlyProp = ps.length === 1 ? ps[0].id : ''
    const fs = onlyProp ? data.fields.filter((f) => f.propertyId === onlyProp) : []
    set({ clientId: id, propertyId: onlyProp, fieldId: fs.length === 1 ? fs[0].id : '' })
  }

  function pickProperty(id: string) {
    const fs = data.fields.filter((f) => f.propertyId === id)
    set({ propertyId: id, fieldId: fs.length === 1 ? fs[0].id : '' })
  }

  return (
    <div className="card">
      <div className="field">
        <label className="label" htmlFor="ae-client">
          Cliente (produtor)
        </label>
        <select id="ae-client" className="input" value={value.clientId} onChange={(e) => pickClient(e.target.value)}>
          <option value="">Escolha…</option>
          {data.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value={NEW}>+ Cadastrar novo cliente</option>
        </select>
      </div>
      {value.clientId === NEW && (
        <div className="field">
          <label className="label" htmlFor="ae-new-client">
            Nome do novo cliente
          </label>
          <input id="ae-new-client" className="input" value={value.newClient} onChange={(e) => set({ newClient: e.target.value })} autoComplete="off" />
        </div>
      )}

      {value.clientId && (
        <>
          {value.clientId !== NEW && (
            <div className="field">
              <label className="label" htmlFor="ae-prop">
                Propriedade
              </label>
              <select id="ae-prop" className="input" value={value.propertyId} onChange={(e) => pickProperty(e.target.value)}>
                <option value="">Escolha…</option>
                {props.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value={NEW}>+ Cadastrar nova propriedade</option>
              </select>
            </div>
          )}
          {propId === NEW && (
            <div className="field">
              <label className="label" htmlFor="ae-new-prop">
                Nome da propriedade
              </label>
              <input id="ae-new-prop" className="input" placeholder="Ex.: Fazenda Boa Vista" value={value.newProperty} onChange={(e) => set({ newProperty: e.target.value })} autoComplete="off" />
            </div>
          )}
        </>
      )}

      {propId && (
        <>
          {propId !== NEW && (
            <div className="field">
              <label className="label" htmlFor="ae-field">
                Talhão ou pasto
              </label>
              <select id="ae-field" className="input" value={value.fieldId} onChange={(e) => set({ fieldId: e.target.value })}>
                <option value="">Escolha…</option>
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {f.areaCentiHa ? ` · ${(f.areaCentiHa / 100).toLocaleString('pt-BR')} ha` : ''}
                  </option>
                ))}
                <option value={NEW}>+ Cadastrar novo talhão</option>
              </select>
            </div>
          )}
          {fieldId === NEW && (
            <div className="row" style={{ gap: 10, marginTop: 14, marginBottom: 0 }}>
              <div style={{ flex: 2 }}>
                <label className="label" htmlFor="ae-new-field">
                  Nome do talhão
                </label>
                <input id="ae-new-field" className="input" placeholder="Ex.: Pasto Sede" value={value.newFieldName} onChange={(e) => set({ newFieldName: e.target.value })} autoComplete="off" />
              </div>
              <div style={{ flex: 1 }}>
                <label className="label" htmlFor="ae-new-field-area">
                  Área (ha)
                </label>
                <input id="ae-new-field-area" className="input" inputMode="decimal" placeholder="24" value={value.newFieldArea} onChange={(e) => set({ newFieldArea: e.target.value })} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
