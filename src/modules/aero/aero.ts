/**
 * ARGO Aeroagrícola — regras dos dados do serviço de drone.
 * Clientes, propriedades e talhões atendidos, agenda (serviços) e aplicações realizadas.
 * Tudo passa pelo Repository (histórico + fila de sincronização) e é idempotente pela chave do formulário:
 * salvar sem sinal e reenviar não duplica o lançamento.
 */
import type { ArgoDatabase } from '../../db/database'
import { Repository } from '../../db/repository'
import type { AeroApplication, AeroClient, AeroField, AeroProperty, AeroService } from '../../db/types'
import { todayLocal } from '../rebanho/herd'

export class AeroError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AeroError'
  }
}

const ALL = (db: ArgoDatabase) => [db.aeroClients, db.aeroProperties, db.aeroFields, db.aeroServices, db.aeroApplications, db.auditLog, db.outbox, db.meta]
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const clean = (s: string | undefined, max = 120) => (s ?? '').trim().slice(0, max)
const alive = <T extends { deletedAt: string | null }>(r: T | undefined): r is T => !!r && r.deletedAt === null

// ------------------------------------------------------------------ área (hectares)

/** "24" / "24,5" / "24.75" → centésimos de hectare (2450). null se vazio; NaN se inválido. */
export function parseHa(text: string): number | null {
  const t = text.trim().replace(/\s|ha/gi, '')
  if (!t) return null
  const norm = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  if (!/^\d+(\.\d{0,2})?$/.test(norm)) return NaN
  return Math.round(Number(norm) * 100)
}

/** 2450 → "24,5" (para preencher campo). */
export const haInput = (centiHa: number | null | undefined) =>
  centiHa == null ? '' : (centiHa / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false })

/** 2450 → "24,5 ha" */
export const fmtHa = (centiHa: number) => `${(centiHa / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ha`

// ------------------------------------------------------------------ clientes, propriedades, talhões

export interface ClientInput {
  name: string
  phone?: string
  city?: string
  document?: string
  notes?: string
}

function clientFields(i: ClientInput) {
  const name = clean(i.name, 80)
  if (!name) throw new AeroError('Informe o nome do cliente.')
  return { name, phone: clean(i.phone, 40), city: clean(i.city, 60), document: clean(i.document, 30), notes: clean(i.notes, 300) }
}

export function createClient(db: ArgoDatabase, input: ClientInput, key?: string): Promise<AeroClient> {
  return new Repository(db, 'aeroClients').create(clientFields(input), key)
}

export function updateClient(db: ArgoDatabase, id: string, input: ClientInput): Promise<AeroClient> {
  return new Repository(db, 'aeroClients').update(id, clientFields(input))
}

export async function createProperty(db: ArgoDatabase, clientId: string, input: { name: string; city?: string; notes?: string }, key?: string): Promise<AeroProperty> {
  const name = clean(input.name, 80)
  if (!name) throw new AeroError('Informe o nome da propriedade.')
  if (!alive(await db.aeroClients.get(clientId))) throw new AeroError('Cliente não encontrado.')
  return new Repository(db, 'aeroProperties').create({ clientId, name, city: clean(input.city, 60), notes: clean(input.notes, 300) }, key)
}

export function updateProperty(db: ArgoDatabase, id: string, input: { name: string; city?: string; notes?: string }): Promise<AeroProperty> {
  const name = clean(input.name, 80)
  if (!name) throw new AeroError('Informe o nome da propriedade.')
  return new Repository(db, 'aeroProperties').update(id, { name, city: clean(input.city, 60), notes: clean(input.notes, 300) })
}

function validArea(centiHa: number | null): number | null {
  if (centiHa === null) return null
  if (!Number.isInteger(centiHa) || centiHa <= 0) throw new AeroError('Área inválida. Use hectares, ex.: 24 ou 24,5.')
  if (centiHa > 10_000_000) throw new AeroError('Área muito grande. Confira o número.')
  return centiHa
}

export async function createField(db: ArgoDatabase, propertyId: string, input: { name: string; areaCentiHa: number | null; notes?: string }, key?: string): Promise<AeroField> {
  const name = clean(input.name, 80)
  if (!name) throw new AeroError('Informe o nome do talhão ou pasto.')
  const prop = await db.aeroProperties.get(propertyId)
  if (!alive(prop)) throw new AeroError('Propriedade não encontrada.')
  return new Repository(db, 'aeroFields').create({ clientId: prop.clientId, propertyId, name, areaCentiHa: validArea(input.areaCentiHa), ring: null, notes: clean(input.notes, 300) }, key)
}

export function updateField(db: ArgoDatabase, id: string, input: { name: string; areaCentiHa: number | null; notes?: string }): Promise<AeroField> {
  const name = clean(input.name, 80)
  if (!name) throw new AeroError('Informe o nome do talhão ou pasto.')
  return new Repository(db, 'aeroFields').update(id, { name, areaCentiHa: validArea(input.areaCentiHa), notes: clean(input.notes, 300) })
}

/** Grava o contorno real do talhão (desenhado no mapa). Pode atualizar a área com a medida do contorno. */
export function setFieldRing(db: ArgoDatabase, id: string, ring: [number, number][] | null, areaCentiHa?: number): Promise<AeroField> {
  if (ring && ring.length < 3) throw new AeroError('O contorno precisa de pelo menos 3 pontos.')
  return new Repository(db, 'aeroFields').update(id, areaCentiHa ? { ring, areaCentiHa } : { ring })
}

/**
 * Onde é o serviço: escolhe existentes ou cadastra na hora (no campo, sem precisar sair do formulário).
 * As chaves derivadas do formulário impedem duplicar o cadastro se o envio for repetido.
 */
export interface TargetInput {
  clientId?: string
  newClientName?: string
  propertyId?: string
  newPropertyName?: string
  fieldId?: string
  newField?: { name: string; areaCentiHa: number | null }
}

export interface Target {
  client: AeroClient
  property: AeroProperty
  field: AeroField
}

async function resolveTarget(db: ArgoDatabase, t: TargetInput, key: string): Promise<Target> {
  let client = t.clientId ? await db.aeroClients.get(t.clientId) : undefined
  if (!t.clientId) {
    if (!clean(t.newClientName)) throw new AeroError('Escolha ou cadastre o cliente.')
    client = await createClient(db, { name: t.newClientName! }, `${key}:cliente`)
  }
  if (!alive(client)) throw new AeroError('Cliente não encontrado.')

  let property = t.propertyId ? await db.aeroProperties.get(t.propertyId) : undefined
  if (!t.propertyId) {
    if (!clean(t.newPropertyName)) throw new AeroError('Escolha ou cadastre a propriedade.')
    property = await createProperty(db, client.id, { name: t.newPropertyName! }, `${key}:propriedade`)
  }
  if (!alive(property) || property.clientId !== client.id) throw new AeroError('A propriedade não é deste cliente.')

  let field = t.fieldId ? await db.aeroFields.get(t.fieldId) : undefined
  if (!t.fieldId) {
    if (!t.newField || !clean(t.newField.name)) throw new AeroError('Escolha ou cadastre o talhão.')
    field = await createField(db, property.id, t.newField, `${key}:talhao`)
  }
  if (!alive(field) || field.propertyId !== property.id) throw new AeroError('O talhão não é desta propriedade.')
  return { client, property, field }
}

// ------------------------------------------------------------------ agenda (serviços)

export interface ServiceInput extends TargetInput {
  date: string
  time: string
  plannedCentiHa: number | null
  product?: string
  notes?: string
}

function checkWhen(date: string, time: string) {
  if (!DATE.test(date)) throw new AeroError('Informe o dia.')
  if (!TIME.test(time)) throw new AeroError('Informe o horário (ex.: 07:00).')
}

export async function scheduleService(db: ArgoDatabase, input: ServiceInput, key: string): Promise<AeroService> {
  checkWhen(input.date, input.time)
  const planned = validArea(input.plannedCentiHa)
  return db.transaction('rw', ALL(db), async () => {
    const existing = await db.aeroServices.get(key)
    if (existing) return existing
    const { client, property, field } = await resolveTarget(db, input, key)
    return new Repository(db, 'aeroServices').create(
      {
        clientId: client.id,
        propertyId: property.id,
        fieldId: field.id,
        date: input.date,
        time: input.time,
        plannedCentiHa: planned ?? field.areaCentiHa,
        product: clean(input.product, 120),
        notes: clean(input.notes, 300),
        status: 'agendado',
        statusReason: '',
      },
      key,
    )
  })
}

/** Remarcar / corrigir um serviço ainda agendado. */
export async function updateService(db: ArgoDatabase, id: string, input: Pick<ServiceInput, 'date' | 'time' | 'plannedCentiHa' | 'product' | 'notes'>): Promise<AeroService> {
  checkWhen(input.date, input.time)
  const s = await db.aeroServices.get(id)
  if (!alive(s)) throw new AeroError('Serviço não encontrado.')
  if (s.status !== 'agendado') throw new AeroError('Só dá para alterar serviço ainda agendado.')
  return new Repository(db, 'aeroServices').update(id, { date: input.date, time: input.time, plannedCentiHa: validArea(input.plannedCentiHa), product: clean(input.product, 120), notes: clean(input.notes, 300) })
}

export async function setServiceStatus(db: ArgoDatabase, id: string, status: 'agendado' | 'concluido' | 'cancelado', reason = ''): Promise<AeroService> {
  const s = await db.aeroServices.get(id)
  if (!alive(s)) throw new AeroError('Serviço não encontrado.')
  if (status === 'cancelado' && !clean(reason)) throw new AeroError('Informe o motivo do cancelamento.')
  return new Repository(db, 'aeroServices').update(id, { status, statusReason: clean(reason, 200) })
}

// ------------------------------------------------------------------ aplicações

export interface ApplicationInput extends TargetInput {
  /** serviço agendado (cliente, propriedade e talhão vêm dele) */
  serviceId?: string | null
  date: string
  appliedCentiHa: number | null
  product?: string
  notes?: string
  /** com serviço: marcar o serviço como concluído (false = ficou parte para outro dia) */
  completeService?: boolean
}

export async function recordApplication(db: ArgoDatabase, input: ApplicationInput, key: string): Promise<AeroApplication> {
  if (!DATE.test(input.date)) throw new AeroError('Informe a data da aplicação.')
  if (input.date > todayLocal()) throw new AeroError('A data da aplicação não pode ser no futuro.')
  const applied = validArea(input.appliedCentiHa)
  if (!applied) throw new AeroError('Informe a área aplicada (ha).')
  return db.transaction('rw', ALL(db), async () => {
    const existing = await db.aeroApplications.get(key)
    if (existing) return existing
    let target: TargetInput = input
    let service: AeroService | undefined
    if (input.serviceId) {
      service = await db.aeroServices.get(input.serviceId)
      if (!alive(service)) throw new AeroError('Serviço não encontrado.')
      if (service.status === 'cancelado') throw new AeroError('Este serviço foi cancelado.')
      target = { clientId: service.clientId, propertyId: service.propertyId, fieldId: service.fieldId }
    }
    const { client, property, field } = await resolveTarget(db, target, key)
    const app = await new Repository(db, 'aeroApplications').create(
      {
        serviceId: service?.id ?? null,
        clientId: client.id,
        propertyId: property.id,
        fieldId: field.id,
        date: input.date,
        appliedCentiHa: applied,
        product: clean(input.product, 120) || service?.product || '',
        notes: clean(input.notes, 300),
        status: 'ativa',
        cancelReason: '',
      },
      key,
    )
    if (service && input.completeService && service.status === 'agendado') {
      await new Repository(db, 'aeroServices').update(service.id, { status: 'concluido', statusReason: '' })
    }
    return app
  })
}

export async function cancelApplication(db: ArgoDatabase, id: string, reason: string): Promise<AeroApplication> {
  if (!clean(reason)) throw new AeroError('Informe o motivo.')
  const a = await db.aeroApplications.get(id)
  if (!alive(a)) throw new AeroError('Aplicação não encontrada.')
  if (a.status === 'cancelada') return a
  return new Repository(db, 'aeroApplications').update(id, { status: 'cancelada', cancelReason: clean(reason, 200) })
}

// ------------------------------------------------------------------ consultas (funções puras)

export const activeApps = (apps: readonly AeroApplication[]) => apps.filter((a) => a.deletedAt === null && a.status === 'ativa')

const when = (s: Pick<AeroService, 'date' | 'time'>) => `${s.date}T${s.time}`

/** Agendados ainda não feitos, do mais próximo ao mais distante (atrasados primeiro). */
export function scheduled(services: readonly AeroService[]): AeroService[] {
  return services.filter((s) => s.deletedAt === null && s.status === 'agendado').sort((a, b) => when(a).localeCompare(when(b)))
}

/** Próximo serviço: o primeiro agendado de hoje em diante (null se a agenda estiver vazia). */
export function nextService(services: readonly AeroService[], today = todayLocal()): AeroService | null {
  return scheduled(services).find((s) => s.date >= today) ?? null
}

export const isOverdue = (s: AeroService, today = todayLocal()) => s.status === 'agendado' && s.date < today

/** Quanto já foi aplicado num serviço (soma das aplicações ativas ligadas a ele). */
export function appliedFor(serviceId: string, apps: readonly AeroApplication[]): number {
  return activeApps(apps).filter((a) => a.serviceId === serviceId).reduce((t, a) => t + a.appliedCentiHa, 0)
}

export interface AeroReport {
  count: number
  totalCentiHa: number
  byClient: { clientId: string; count: number; centiHa: number }[]
  list: AeroApplication[]
}

/** Aplicações realizadas no período (datas inclusivas), opcionalmente de um cliente. Soma a área EFETIVAMENTE aplicada. */
export function applicationsReport(apps: readonly AeroApplication[], from: string, to: string, clientId?: string | null): AeroReport {
  const list = activeApps(apps)
    .filter((a) => a.date >= from && a.date <= to && (!clientId || a.clientId === clientId))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const map = new Map<string, { clientId: string; count: number; centiHa: number }>()
  for (const a of list) {
    const r = map.get(a.clientId) ?? { clientId: a.clientId, count: 0, centiHa: 0 }
    r.count++
    r.centiHa += a.appliedCentiHa
    map.set(a.clientId, r)
  }
  return {
    count: list.length,
    totalCentiHa: list.reduce((t, a) => t + a.appliedCentiHa, 0),
    byClient: [...map.values()].sort((a, b) => b.centiHa - a.centiHa),
    list,
  }
}

/** "Hoje, 07h", "Amanhã, 14h30", "Qui, 11/12, 07h" */
export function whenLabel(date: string, time: string, today = todayLocal()): string {
  const hh = time.endsWith(':00') ? `${time.slice(0, 2)}h` : `${time.slice(0, 2)}h${time.slice(3)}`
  const t = Date.parse(`${today}T00:00:00Z`)
  const d = Date.parse(`${date}T00:00:00Z`)
  const diff = Math.round((d - t) / 86400000)
  if (diff === 0) return `Hoje, ${hh}`
  if (diff === 1) return `Amanhã, ${hh}`
  if (diff === -1) return `Ontem, ${hh}`
  const wd = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(d).replace('.', '')
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${date.slice(8, 10)}/${date.slice(5, 7)}, ${hh}`
}

export const formatDayBr = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
