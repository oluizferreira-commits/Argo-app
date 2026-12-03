import { afterEach, describe, expect, it } from 'vitest'
import { readAppMode, writeAppMode } from './appMode'

// Os testes rodam no Node (sem navegador): sessionStorage simples em memória.
const mem = new Map<string, string>()
globalThis.sessionStorage ??= {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size
  },
} as Storage

describe('escolha do aplicativo (Fazenda × Aeroagrícola)', () => {
  afterEach(() => sessionStorage.clear())

  it('sem escolha na sessão, pede para escolher', () => {
    expect(readAppMode()).toBeNull()
  })

  it('guarda a escolha da sessão e volta à tela de escolha ao trocar', () => {
    writeAppMode('aero')
    expect(readAppMode()).toBe('aero')
    writeAppMode('fazenda')
    expect(readAppMode()).toBe('fazenda')
    writeAppMode(null)
    expect(readAppMode()).toBeNull()
  })

  it('ignora valor estranho guardado', () => {
    sessionStorage.setItem('argo-app-mode', 'outro')
    expect(readAppMode()).toBeNull()
  })
})
