import { useState } from 'react'
import { Link } from 'react-router'
import { useAppMode } from '../../app/appMode'
import { exportBackupNow } from '../../backup/exportNow'
import { db } from '../../db/database'
import { Icon, type IconName } from '../../components/Icon'
import { Notice } from './ServicePages'

const LINKS: { to: string; label: string; detail: string; icon: IconName }[] = [
  { to: '/agenda', label: 'Agenda', detail: 'Marcar e consultar atendimentos', icon: 'calendar' },
  { to: '/clientes', label: 'Clientes', detail: 'Produtores, propriedades e talhões', icon: 'people' },
  { to: '/relatorios', label: 'Relatórios', detail: 'Hectares aplicados por cliente e período', icon: 'chart' },
  { to: '/servicos?aba=realizados', label: 'Histórico', detail: 'Aplicações realizadas', icon: 'list' },
]

export function AeroMaisPage() {
  const app = useAppMode()
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  async function backup() {
    try {
      const r = await exportBackupNow(db)
      if (r === 'feito') setMsg({ kind: 'ok', text: 'Backup salvo (inclui ARGO Fazendas e ARGO Aeroagrícola).' })
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message })
    }
  }
  return (
    <>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="ae-row">
            <span className="status-icon">
              <Icon name={l.icon} size={22} />
            </span>
            <div className="ae-row-body">
              <div className="ae-row-title">{l.label}</div>
              <div className="ae-row-detail">{l.detail}</div>
            </div>
            <Icon name="chevronRight" size={20} />
          </Link>
        ))}
      </div>
      <button className="btn btn-outline btn-block" onClick={backup}>
        <Icon name="download" /> Fazer backup agora
      </button>
      <Notice msg={msg} />
      {app && (
        <button className="btn btn-gold btn-block" onClick={app.switchApp} data-testid="switch-area">
          <Icon name="arrows" /> Trocar de área
        </button>
      )}
      <p className="muted" style={{ textAlign: 'center', fontSize: 14 }}>
        ARGO Aeroagrícola · versão {__APP_VERSION__}
        <br />
        Os dados ficam no aparelho e funcionam sem sinal.
      </p>
    </>
  )
}
