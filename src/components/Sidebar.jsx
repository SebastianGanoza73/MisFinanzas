import { NavLink, useLocation } from 'react-router-dom'
import { ChartColumn, Download, House, List, Target, Settings } from 'lucide-react'

const periodos = [
  { to: '/resumen-semanal', label: 'Semana' },
  { to: '/balance-mensual', label: 'Mes' },
]

function estiloEnlace({ isActive }) {
  const base = 'flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-center text-[11px] font-semibold'

  return isActive
    ? `${base} bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400`
    : `${base} text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800`
}

export default function Sidebar() {
  const { pathname } = useLocation()
  const periodoActual = periodos.find((periodo) => periodo.to === pathname)

  const secciones = [
    { to: '/', label: 'Inicio', Icon: House },
    { to: '/historial', label: 'Movimientos', Icon: List },
    { to: '/metas-ahorro', label: 'Metas', Icon: Target },
    {
      to: periodoActual?.to ?? '/resumen-semanal',
      label: 'Análisis',
      Icon: ChartColumn,
    },
  ]

  return (
    <aside className="sticky top-0 hidden h-dvh w-24 shrink-0 flex-col overflow-y-auto px-1.5 py-3 sm:flex">
      <nav aria-label="Navegación principal" className="my-auto flex flex-col gap-1 rounded-3xl border border-black/5 bg-white p-1 shadow-sm dark:border-white/10 dark:bg-gray-900">
        {secciones.map(({ to, label, Icon }) => (
          <NavLink key={label} to={to} end className={estiloEnlace}>
            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
        <NavLink to="/exportar" aria-label="Exportar a Excel" className={estiloEnlace}><Download size={20} aria-hidden="true" />Exportar</NavLink>
        <NavLink to="/ajustes" className={estiloEnlace}><Settings size={20} aria-hidden="true" />Ajustes</NavLink>
      </nav>
    </aside>
  )
}
