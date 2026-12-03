import { useEffect, useState } from 'react'
import { RouterProvider } from 'react-router'
import { AeroMark, AeroWordmark } from './AeroMark'
import { aeroRouter } from './routes'

/**
 * ARGO Aeroagrícola (serviço de drone). Abre com a identidade (drone branco sobre fundo preto)
 * e segue para a tela Início. Dados próprios, separados do ARGO Fazendas.
 */
export function AeroApp() {
  const [splash, setSplash] = useState<'on' | 'leaving' | 'off'>('on')

  useEffect(() => {
    const html = document.documentElement
    html.classList.add('is-aero')
    const meta = document.querySelector('meta[name="theme-color"]')
    const prev = meta?.getAttribute('content') ?? null
    meta?.setAttribute('content', '#000000')
    return () => {
      html.classList.remove('is-aero')
      if (meta && prev) meta.setAttribute('content', prev)
    }
  }, [])

  useEffect(() => {
    const t1 = setTimeout(() => setSplash('leaving'), 1200)
    const t2 = setTimeout(() => setSplash('off'), 1550)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [])

  return (
    <div className="aero" data-testid="aero-app">
      <RouterProvider router={aeroRouter} />
      {splash !== 'off' && (
        <div className={`ae-splash${splash === 'leaving' ? ' is-leaving' : ''}`} data-testid="aero-splash" onClick={() => setSplash('off')}>
          <AeroMark size={260} />
          <AeroWordmark size="l" />
        </div>
      )}
    </div>
  )
}
