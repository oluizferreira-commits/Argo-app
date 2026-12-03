import { Icon } from '../../components/Icon'

/**
 * ARGO Aeroagrícola (drones). Aplicativo separado do ARGO Fazenda, construído do zero.
 * Ainda sem funcionalidades: as telas entram conforme o projeto for enviado — nada fictício aqui.
 */
export function AeroApp({ onSwitch }: { onSwitch: () => void }) {
  return (
    <div className="gate" data-testid="aero-app">
      <div className="gate-inner">
        <div className="gate-brand">
          <img src={`${import.meta.env.BASE_URL}logo-mark.svg`} alt="" />
          <div className="brand-name">ARGO</div>
          <div className="brand-sub">Aeroagrícola</div>
        </div>
        <div className="card empty" style={{ textAlign: 'center' }}>
          <div className="status-icon" style={{ margin: '0 auto' }}>
            <Icon name="drone" size={28} />
          </div>
          <h1 style={{ fontSize: 22, marginTop: 10 }}>ARGO Aeroagrícola</h1>
          <p style={{ marginTop: 14 }}>
            <span className="badge badge-gold">
              <Icon name="clock" size={14} /> Em construção
            </span>
          </p>
          <p className="muted" style={{ marginTop: 14 }}>
            O aplicativo de drones está sendo montado. As telas aparecem aqui conforme cada parte do projeto ficar pronta.
          </p>
        </div>
        <button className="btn btn-outline-light btn-block" onClick={onSwitch} data-testid="switch-app">
          <Icon name="arrows" /> Trocar de aplicativo
        </button>
      </div>
    </div>
  )
}
