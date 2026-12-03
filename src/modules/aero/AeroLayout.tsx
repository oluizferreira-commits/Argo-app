import { NavLink, Outlet, useLocation, useMatches, useNavigate } from 'react-router'
import { Icon } from '../../components/Icon'
import { AeroMark, AeroWordmark } from './AeroMark'

const TABS = [
  { path: '/', label: 'Início', icon: 'home' as const },
  { path: '/servicos', label: 'Serviços', icon: 'drone' as const },
  { path: '/mais', label: 'Mais', icon: 'more' as const },
]

/** Estrutura do ARGO Aeroagrícola: marca + título nas abas; voltar + título nas demais telas; barra inferior. */
export function AeroLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const matches = useMatches()
  const title = (matches.at(-1)?.handle as { title?: string } | undefined)?.title ?? 'ARGO Aeroagrícola'
  const isTab = TABS.some((t) => t.path === pathname)

  return (
    <div className="ae-app">
      <header className="ae-head">
        {isTab ? (
          <>
            <div className="ae-brand">
              <AeroMark size={92} />
              <AeroWordmark />
            </div>
            <h1 className="ae-title">{title}</h1>
          </>
        ) : (
          <div className="ae-subhead">
            <button className="ae-back" onClick={() => navigate(-1)} aria-label="Voltar">
              <Icon name="chevronLeft" size={24} />
            </button>
            <h1>{title}</h1>
          </div>
        )}
      </header>
      <main className="ae-main" key={pathname}>
        <Outlet />
      </main>
      <nav className="ae-tabbar" aria-label="Navegação do Aeroagrícola">
        {TABS.map((t) => (
          <NavLink key={t.path} to={t.path} end={t.path === '/'} className={({ isActive }) => `ae-tab${isActive ? ' active' : ''}`} data-testid={`ae-tab-${t.label}`}>
            <Icon name={t.icon} size={26} />
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
