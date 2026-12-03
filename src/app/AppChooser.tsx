import { useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { AeroApp } from '../modules/aero/AeroApp'
import { AeroMark } from '../modules/aero/AeroMark'
import { AppModeContext, readAppMode, writeAppMode, type AppMode } from './appMode'

/** Ao trocar de área, cada uma começa pela sua tela inicial. */
function goHome() {
  if (window.location.hash && window.location.hash !== '#/') window.location.hash = '#/'
}

/**
 * Entrada do ARGO: "Em qual área você quer entrar?"
 * - ARGO Fazendas: o app da fazenda, exatamente como já era (escolha da fazenda, PIN, painel…).
 * - ARGO Aeroagrícola: o serviço de drone, com dados próprios.
 */
export function AppChooser({ farm }: { farm: ReactNode }) {
  const [mode, setMode] = useState<AppMode | null>(readAppMode)

  function pick(m: AppMode | null) {
    goHome()
    writeAppMode(m)
    setMode(m)
  }

  if (!mode) {
    return (
      <div className="gate gate-choose" data-testid="app-chooser">
        <div className="gate-inner">
          <div className="gate-brand" style={{ marginTop: 24 }}>
            <div className="brand-name">ARGO</div>
            <div className="byline">by Luiz Ferreira</div>
          </div>
          <h1 className="gate-title">Em qual área você quer entrar?</h1>
          <div className="stack" style={{ gap: 16 }}>
            <button className="gate-area gate-area-farm" onClick={() => pick('fazenda')} data-testid="pick-fazenda">
              <span className="gate-area-logo">
                <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" />
              </span>
              <span>
                <span className="gate-area-name">ARGO Fazendas</span>
                <span className="gate-area-detail">Gestão pecuária: rebanho, pastos, vendas e financeiro</span>
              </span>
              <Icon name="chevronRight" size={24} />
            </button>
            <button className="gate-area gate-area-aero" onClick={() => pick('aero')} data-testid="pick-aero">
              <span className="gate-area-logo">
                <AeroMark size={66} />
              </span>
              <span>
                <span className="gate-area-name">ARGO Aeroagrícola</span>
                <span className="gate-area-detail">Serviços de drone: agenda, clientes e aplicações</span>
              </span>
              <Icon name="chevronRight" size={24} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <AppModeContext.Provider value={{ mode, switchApp: () => pick(null) }}>
      {mode === 'aero' ? <AeroApp /> : farm}
    </AppModeContext.Provider>
  )
}
