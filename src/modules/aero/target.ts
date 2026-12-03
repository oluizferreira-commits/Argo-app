import type { TargetInput } from './aero'
import { parseHa } from './aero'

export const NEW = '__novo'

/** Escolha de cliente → propriedade → talhão, com opção de cadastrar na hora (no campo). */
export interface TargetState {
  clientId: string
  newClient: string
  propertyId: string
  newProperty: string
  fieldId: string
  newFieldName: string
  newFieldArea: string
}

export const emptyTarget = (init?: Partial<TargetState>): TargetState => ({
  clientId: '',
  newClient: '',
  propertyId: '',
  newProperty: '',
  fieldId: '',
  newFieldName: '',
  newFieldArea: '',
  ...init,
})

/** Converte a escolha da tela para o que as regras gravam. Devolve texto de erro se faltar algo. */
export function toTargetInput(t: TargetState): TargetInput | string {
  if (!t.clientId) return 'Escolha o cliente.'
  const out: TargetInput = {}
  if (t.clientId === NEW) {
    if (!t.newClient.trim()) return 'Digite o nome do novo cliente.'
    out.newClientName = t.newClient
  } else out.clientId = t.clientId
  const prop = t.clientId === NEW ? NEW : t.propertyId
  if (!prop) return 'Escolha a propriedade.'
  if (prop === NEW) {
    if (!t.newProperty.trim()) return 'Digite o nome da propriedade.'
    out.newPropertyName = t.newProperty
  } else out.propertyId = prop
  const field = prop === NEW ? NEW : t.fieldId
  if (!field) return 'Escolha o talhão ou pasto.'
  if (field === NEW) {
    if (!t.newFieldName.trim()) return 'Digite o nome do talhão ou pasto.'
    const area = parseHa(t.newFieldArea)
    if (Number.isNaN(area)) return 'Área do talhão inválida. Use hectares, ex.: 24 ou 24,5.'
    out.newField = { name: t.newFieldName, areaCentiHa: area }
  } else out.fieldId = field
  return out
}

