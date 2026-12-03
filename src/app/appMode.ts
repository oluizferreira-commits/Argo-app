import { createContext, useContext } from 'react'

/**
 * Qual aplicativo está aberto: ARGO Fazenda (gestão pecuária) ou ARGO Aeroagrícola (drones).
 * A escolha vale para a sessão: ao abrir o app de novo (depois de fechado), a escolha é pedida outra vez.
 * Recarregar a página (ex.: ao atualizar o app) mantém a escolha.
 */
export type AppMode = 'fazenda' | 'aero'

const KEY = 'argo-app-mode'

export function readAppMode(): AppMode | null {
  try {
    const v = sessionStorage.getItem(KEY)
    return v === 'fazenda' || v === 'aero' ? v : null
  } catch {
    return null
  }
}

export function writeAppMode(mode: AppMode | null) {
  try {
    if (mode) sessionStorage.setItem(KEY, mode)
    else sessionStorage.removeItem(KEY)
  } catch {
    /* armazenamento de sessão indisponível: a escolha será pedida de novo */
  }
}

export interface AppModeValue {
  mode: AppMode
  /** Volta à tela de escolha (ARGO Fazenda × ARGO Aeroagrícola). */
  switchApp: () => void
}

export const AppModeContext = createContext<AppModeValue | null>(null)

export function useAppMode(): AppModeValue | null {
  return useContext(AppModeContext)
}
