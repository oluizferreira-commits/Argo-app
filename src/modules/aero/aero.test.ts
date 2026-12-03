import { afterEach, describe, expect, it } from 'vitest'
import { newId } from '../../core/ids'
import { createDatabase, type ArgoDatabase } from '../../db/database'
import { createFarm } from '../fazendas/farms'
import { todayLocal } from '../rebanho/herd'
import { addDays } from '../vendas/sales'
import {
  AeroError,
  appliedFor,
  applicationsReport,
  cancelApplication,
  createClient,
  createField,
  createProperty,
  nextService,
  parseHa,
  recordApplication,
  scheduleService,
  setServiceStatus,
  whenLabel,
} from './aero'

let db: ArgoDatabase
afterEach(async () => db?.delete())

async function setup() {
  db = createDatabase(`test-${newId()}`)
  const client = await createClient(db, { name: 'João Produtor', city: 'Cidade' })
  const prop = await createProperty(db, client.id, { name: 'Fazenda Boa Vista' })
  const field = await createField(db, prop.id, { name: 'Talhão 1', areaCentiHa: 2400 })
  return { client, prop, field }
}

describe('área em hectares', () => {
  it('lê 24, 24,5, 24.75 e 1.234,5', () => {
    expect(parseHa('24')).toBe(2400)
    expect(parseHa('24,5')).toBe(2450)
    expect(parseHa('24.75')).toBe(2475)
    expect(parseHa('1.234,5')).toBe(123450)
    expect(parseHa(' ')).toBeNull()
    expect(parseHa('abc')).toBeNaN()
  })
})

describe('ARGO Aeroagrícola', () => {
  it('cliente, propriedade e talhão ficam em registros próprios, sem virar fazenda do ARGO Fazendas', async () => {
    const { client, prop, field } = await setup()
    expect(prop.clientId).toBe(client.id)
    expect(field).toMatchObject({ clientId: client.id, propertyId: prop.id, areaCentiHa: 2400, ring: null })
    expect(await db.farms.count()).toBe(0)
    expect('farmId' in client || 'farmId' in prop || 'farmId' in field).toBe(false)
    // histórico e fila de sincronização
    expect(await db.auditLog.where('entity').equals('aeroClients').count()).toBeGreaterThan(0)
    expect(await db.outbox.count()).toBe(3)
  })

  it('agendar com cadastro na hora (cliente, propriedade e talhão novos) e reenvio não duplica', async () => {
    db = createDatabase(`test-${newId()}`)
    const key = newId()
    const input = { newClientName: 'Maria', newPropertyName: 'Sítio Novo', newField: { name: 'Pasto Sede', areaCentiHa: 2400 }, date: addDays(todayLocal(), 1), time: '07:00', plannedCentiHa: null }
    const s1 = await scheduleService(db, input, key)
    const s2 = await scheduleService(db, input, key)
    expect(s2.id).toBe(s1.id)
    expect(await db.aeroServices.count()).toBe(1)
    expect(await db.aeroClients.count()).toBe(1)
    expect(await db.aeroProperties.count()).toBe(1)
    expect(await db.aeroFields.count()).toBe(1)
    expect(s1.plannedCentiHa).toBe(2400) // sem área prevista: usa a do talhão
  })

  it('próximo serviço = primeiro agendado de hoje em diante; agenda vazia = null', async () => {
    const { client, prop, field } = await setup()
    const t = { clientId: client.id, propertyId: prop.id, fieldId: field.id, plannedCentiHa: 2400 }
    expect(nextService(await db.aeroServices.toArray())).toBeNull()
    await scheduleService(db, { ...t, date: addDays(todayLocal(), 3), time: '08:00' }, newId())
    const amanha = await scheduleService(db, { ...t, date: addDays(todayLocal(), 1), time: '07:00' }, newId())
    await scheduleService(db, { ...t, date: addDays(todayLocal(), -2), time: '07:00' }, newId()) // atrasado
    const cancelado = await scheduleService(db, { ...t, date: todayLocal(), time: '06:00' }, newId())
    await setServiceStatus(db, cancelado.id, 'cancelado', 'Chuva')
    expect(nextService(await db.aeroServices.toArray())?.id).toBe(amanha.id)
  })

  it('aplicação parcial de serviço agendado: relatório soma a área EFETIVAMENTE aplicada', async () => {
    const { client, prop, field } = await setup()
    const s = await scheduleService(db, { clientId: client.id, propertyId: prop.id, fieldId: field.id, date: todayLocal(), time: '07:00', plannedCentiHa: 2400 }, newId())
    const key = newId()
    const a1 = await recordApplication(db, { serviceId: s.id, date: todayLocal(), appliedCentiHa: 1500, completeService: false }, key)
    await recordApplication(db, { serviceId: s.id, date: todayLocal(), appliedCentiHa: 1500, completeService: false }, key) // reenvio
    expect(await db.aeroApplications.count()).toBe(1)
    expect(a1).toMatchObject({ clientId: client.id, propertyId: prop.id, fieldId: field.id, serviceId: s.id })
    expect((await db.aeroServices.get(s.id))!.status).toBe('agendado') // ficou parte para outro dia
    await recordApplication(db, { serviceId: s.id, date: todayLocal(), appliedCentiHa: 900, completeService: true }, newId())
    expect((await db.aeroServices.get(s.id))!.status).toBe('concluido')
    const apps = await db.aeroApplications.toArray()
    expect(appliedFor(s.id, apps)).toBe(2400)
    const r = applicationsReport(apps, addDays(todayLocal(), -30), todayLocal())
    expect(r).toMatchObject({ count: 2, totalCentiHa: 2400 })
    expect(r.byClient).toEqual([{ clientId: client.id, count: 2, centiHa: 2400 }])
  })

  it('atendimento feito na hora (sem agenda), cancelamento e filtros do relatório', async () => {
    const { client, prop, field } = await setup()
    const outro = await createClient(db, { name: 'Pedro' })
    const a = await recordApplication(db, { clientId: client.id, propertyId: prop.id, fieldId: field.id, date: todayLocal(), appliedCentiHa: 1000 }, newId())
    expect(a.serviceId).toBeNull()
    await recordApplication(db, { clientId: outro.id, newPropertyName: 'Sítio', newField: { name: 'T2', areaCentiHa: null }, date: addDays(todayLocal(), -40), appliedCentiHa: 500 }, newId())
    let apps = await db.aeroApplications.toArray()
    expect(applicationsReport(apps, addDays(todayLocal(), -60), todayLocal()).totalCentiHa).toBe(1500)
    expect(applicationsReport(apps, addDays(todayLocal(), -30), todayLocal()).totalCentiHa).toBe(1000) // período
    expect(applicationsReport(apps, addDays(todayLocal(), -60), todayLocal(), outro.id).totalCentiHa).toBe(500) // cliente
    await cancelApplication(db, a.id, 'Lançado errado')
    apps = await db.aeroApplications.toArray()
    expect(applicationsReport(apps, addDays(todayLocal(), -60), todayLocal()).totalCentiHa).toBe(500)
  })

  it('recusa dados inválidos', async () => {
    const { client, prop, field } = await setup()
    const t = { clientId: client.id, propertyId: prop.id, fieldId: field.id }
    await expect(recordApplication(db, { ...t, date: todayLocal(), appliedCentiHa: null }, newId())).rejects.toThrow(AeroError)
    await expect(recordApplication(db, { ...t, date: addDays(todayLocal(), 1), appliedCentiHa: 100 }, newId())).rejects.toThrow(/futuro/)
    await expect(scheduleService(db, { ...t, date: todayLocal(), time: '25:00', plannedCentiHa: null }, newId())).rejects.toThrow(/horário/)
    const outro = await createClient(db, { name: 'Outro' })
    await expect(recordApplication(db, { clientId: outro.id, propertyId: prop.id, fieldId: field.id, date: todayLocal(), appliedCentiHa: 100 }, newId())).rejects.toThrow(/não é deste cliente/)
    expect(await db.aeroApplications.count()).toBe(0)
  })

  it('não mexe nos dados da fazenda', async () => {
    db = createDatabase(`test-${newId()}`)
    const farm = await createFarm(db, { name: 'Minha Fazenda', responsible: '', city: '' }, '')
    await createClient(db, { name: 'Cliente drone' })
    expect((await db.farms.toArray()).map((f) => f.id)).toEqual([farm.id])
    expect(await db.clients.count()).toBe(0) // clientes de venda de gado continuam separados
  })

  it('rótulos de dia e hora', () => {
    const today = '2026-12-03'
    expect(whenLabel('2026-12-04', '07:00', today)).toBe('Amanhã, 07h')
    expect(whenLabel('2026-12-03', '14:30', today)).toBe('Hoje, 14h30')
    expect(whenLabel('2026-12-10', '07:00', today)).toMatch(/^Qui, 10\/12, 07h$/)
  })
})
