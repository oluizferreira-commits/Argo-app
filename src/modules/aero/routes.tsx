import { createHashRouter } from 'react-router'
import { AeroLayout } from './AeroLayout'
import { ApplicationFormPage, ApplicationPage } from './ApplicationPages'
import { ClientesPage, ClientFormPage, ClientPage } from './ClientPages'
import { FieldPage } from './FieldPage'
import { AeroHomePage } from './HomePage'
import { AeroMaisPage } from './MaisPage'
import { AeroReportsPage } from './ReportsPage'
import { AgendaPage, ServiceEditPage, ServiceFormPage, ServicePage, ServicosPage } from './ServicePages'

const t = (title: string) => ({ title })

/** Navegação própria do ARGO Aeroagrícola (as rotas da fazenda não são afetadas). */
export const aeroRouter = createHashRouter([
  {
    element: <AeroLayout />,
    children: [
      { path: '/', element: <AeroHomePage />, handle: t('Início') },
      { path: '/servicos', element: <ServicosPage />, handle: t('Serviços') },
      { path: '/mais', element: <AeroMaisPage />, handle: t('Mais') },
      { path: '/agenda', element: <AgendaPage />, handle: t('Agenda') },
      { path: '/servicos/novo', element: <ServiceFormPage />, handle: t('Agendar serviço') },
      { path: '/servicos/:id', element: <ServicePage />, handle: t('Serviço') },
      { path: '/servicos/:id/editar', element: <ServiceEditPage />, handle: t('Remarcar serviço') },
      { path: '/aplicacoes/nova', element: <ApplicationFormPage />, handle: t('Registrar aplicação') },
      { path: '/aplicacoes/:id', element: <ApplicationPage />, handle: t('Aplicação') },
      { path: '/clientes', element: <ClientesPage />, handle: t('Clientes') },
      { path: '/clientes/novo', element: <ClientFormPage />, handle: t('Novo cliente') },
      { path: '/clientes/:id', element: <ClientPage />, handle: t('Cliente') },
      { path: '/clientes/:id/editar', element: <ClientFormPage />, handle: t('Editar cliente') },
      { path: '/talhoes/:id', element: <FieldPage />, handle: t('Talhão') },
      { path: '/relatorios', element: <AeroReportsPage />, handle: t('Relatórios') },
      { path: '*', element: <AeroHomePage />, handle: t('Início') },
    ],
  },
])
