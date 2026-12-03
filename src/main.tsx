import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { AppChooser } from './app/AppChooser'
import { router } from './app/routes'
import { db } from './db/database'
import { getDeviceId } from './db/device'
import { UpdatePrompt } from './components/UpdatePrompt'
import { FarmGate } from './modules/fazendas/FarmGate'
import { requestPersistentStorage } from './platform/storage'
import '@fontsource-variable/fraunces/wght.css'
import './styles/global.css'

async function boot() {
  try {
    await db.open()
    await getDeviceId(db)
  } catch (e) {
    showFatal(`Não foi possível abrir o banco de dados local: ${(e as Error).message}`)
    return
  }
  // Pede proteção contra limpeza automática (não bloqueia a abertura do app).
  void requestPersistentStorage()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppChooser
        farm={
          <FarmGate>
            <RouterProvider router={router} />
          </FarmGate>
        }
      />
      <UpdatePrompt />
    </StrictMode>,
  )
}

function showFatal(message: string) {
  const root = document.getElementById('root')!
  root.innerHTML = ''
  const box = document.createElement('div')
  box.style.cssText = 'padding:24px;font-family:-apple-system,sans-serif;color:#7a1912'
  box.textContent = message
  root.appendChild(box)
}

void boot()
