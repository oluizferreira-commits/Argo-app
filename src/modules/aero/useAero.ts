import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/database'
import type { AeroApplication, AeroClient, AeroField, AeroProperty, AeroService } from '../../db/types'

export interface AeroData {
  clients: AeroClient[]
  properties: AeroProperty[]
  fields: AeroField[]
  services: AeroService[]
  applications: AeroApplication[]
  client: Map<string, AeroClient>
  property: Map<string, AeroProperty>
  field: Map<string, AeroField>
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt-BR')

/** Todos os dados do ARGO Aeroagrícola (reativo: atualiza a cada lançamento). */
export function useAeroData(): AeroData | undefined {
  return useLiveQuery(async () => {
    const [c, p, f, s, a] = await Promise.all([db.aeroClients.toArray(), db.aeroProperties.toArray(), db.aeroFields.toArray(), db.aeroServices.toArray(), db.aeroApplications.toArray()])
    const live = <T extends { deletedAt: string | null }>(l: T[]) => l.filter((r) => r.deletedAt === null)
    const clients = live(c).sort(byName)
    const properties = live(p).sort(byName)
    const fields = live(f).sort(byName)
    return {
      clients,
      properties,
      fields,
      services: live(s),
      applications: live(a),
      client: new Map(clients.map((x) => [x.id, x])),
      property: new Map(properties.map((x) => [x.id, x])),
      field: new Map(fields.map((x) => [x.id, x])),
    }
  })
}

/** "Fazenda Boa Vista · Talhão 1" */
export function placeLabel(d: AeroData, r: { propertyId: string; fieldId: string }): string {
  return [d.property.get(r.propertyId)?.name, d.field.get(r.fieldId)?.name].filter(Boolean).join(' · ') || '—'
}
