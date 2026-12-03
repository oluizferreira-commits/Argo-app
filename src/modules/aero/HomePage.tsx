import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { todayLocal } from '../rebanho/herd'
import { fmtHa, isOverdue, nextService, scheduled, whenLabel } from './aero'
import { AeroMark } from './AeroMark'
import { FieldShape } from './FieldShape'
import { useAeroData } from './useAero'

/** Início do ARGO Aeroagrícola: próximo serviço (dados reais da agenda), Registrar aplicação e acesso rápido. */
export function AeroHomePage() {
  const d = useAeroData()
  if (!d) return null
  const today = todayLocal()
  const next = nextService(d.services, today)
  const overdue = scheduled(d.services).filter((s) => isOverdue(s, today)).length
  const field = next ? d.field.get(next.fieldId) : undefined
  const area = next?.plannedCentiHa ?? field?.areaCentiHa ?? null

  return (
    <>
      {next ? (
        <Link to={`/servicos/${next.id}`} className={`ae-next${field?.ring ? '' : ' no-shape'}`} data-testid="next-service">
          <div>
            <div className="ae-next-eyebrow">Próximo serviço</div>
            <div className="ae-next-client">{d.property.get(next.propertyId)?.name ?? '—'}</div>
            <div className="ae-next-where">
              {[field?.name, area ? fmtHa(area) : null].filter(Boolean).join(' · ')}
            </div>
            <div className="ae-next-where">{d.client.get(next.clientId)?.name}</div>
            <div className="ae-next-when">
              <Icon name="calendar" size={22} /> {whenLabel(next.date, next.time, today)}
            </div>
          </div>
          {field?.ring && <FieldShape ring={field.ring} className="ae-shape" testId="next-shape" />}
        </Link>
      ) : (
        <div className="card empty" data-testid="no-service">
          <div className="status-icon">
            <Icon name="calendar" size={28} />
          </div>
          <p style={{ fontWeight: 700, fontSize: 18 }}>Nenhum serviço agendado</p>
          <Link to="/servicos/novo" className="btn btn-outline btn-block" style={{ marginTop: 16 }}>
            <Icon name="plus" /> Agendar serviço
          </Link>
        </div>
      )}

      {overdue > 0 && (
        <Link to="/agenda" className="notice notice-warn" style={{ textDecoration: 'none' }}>
          <Icon name="alert" />
          <div>
            <strong>{overdue === 1 ? '1 serviço atrasado' : `${overdue} serviços atrasados`}</strong> na agenda: registre a aplicação, remarque ou cancele.
          </div>
        </Link>
      )}

      <Link to="/aplicacoes/nova" className="ae-cta" data-testid="register-application">
        <AeroMark size={56} />
        <span className="ae-cta-sep" />
        <span>Registrar aplicação</span>
        <Icon name="chevronRight" size={26} />
      </Link>

      <h2 className="ae-h2">Acesso rápido</h2>
      <div className="ae-quick">
        <Link to="/agenda" data-testid="quick-agenda">
          <Icon name="calendar" size={38} />
          Agenda
        </Link>
        <Link to="/clientes" data-testid="quick-clientes">
          <Icon name="people" size={38} />
          Clientes
        </Link>
        <Link to="/relatorios" data-testid="quick-relatorios">
          <Icon name="chart" size={38} />
          Relatórios
        </Link>
      </div>
    </>
  )
}
