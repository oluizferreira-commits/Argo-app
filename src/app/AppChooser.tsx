import { useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { AeroApp } from '../modules/aero/AeroApp'
import { AppModeContext, readAppMode, writeAppMode, type AppMode } from './appMode'

/**
 * Entrada do ARGO: antes de tudo, escolhe o aplicativo.
 * - ARGO Fazenda: o app da fazenda, exatamente como já era (escolha da fazenda, PIN, painel…).
 * - ARGO Aeroagrícola: o app de drones, separado.
 */
export function AppChooser({ farm }: { farm: ReactNode }) {
  const [mode, setMode] = useState<AppMode | null>(readAppMode)

  function pick(m: AppMode | null) {
    writeAppMode(m)
    setMode(m)
  }

  if (!mode) {
    return (
      <div className="gate" data-testid="app-chooser">
        <div className="gate-inner">
          <div className="gate-brand">
            <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" />
            <div className="brand-name">ARGO</div>
            <div className="byline">by Luiz Ferreira</div>
          </div>
          <h1 className="gate-title">Qual aplicativo?</h1>
          <div className="stack">
            <button className="gate-app" onClick={() => pick('fazenda')} data-testid="pick-fazenda">
              <span className="gate-app-icon">
                <Icon name="herd" size={34} />
              </span>
              <span className="gate-app-text">
                <span className="gate-app-name">ARGO Fazenda</span>
                <span className="gate-app-detail">Gestão pecuária: rebanho, pastos, vendas, financeiro</span>
              </span>
              <Icon name="chevronRight" size={22} />
            </button>
            <button className="gate-app" onClick={() => pick('aero')} data-testid="pick-aero">
              <span className="gate-app-icon">
                <Icon name="drone" size={34} />
              </span>
              <span className="gate-app-text">
                <span className="gate-app-name">ARGO Aeroagrícola</span>
                <span className="gate-app-detail">Drones e aplicações aéreas</span>
              </span>
              <Icon name="chevronRight" size={22} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <AppModeContext.Provider value={{ mode, switchApp: () => pick(null) }}>
      {mode === 'aero' ? <AeroApp onSwitch={() => pick(null)} /> : farm}
    </AppModeContext.Provider>
  )
}
