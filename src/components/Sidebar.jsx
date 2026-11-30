
import { NavLink, useLocation } from 'react-router-dom'
import {
  House,
  Wallet,
  ArrowLeftRight,
  Target,
  ChartPie,
  ChartNoAxesColumnIncreasing,
  Download,
  Settings
} from 'lucide-react'

const periodos = ['/resumen-semanal', '/balance-mensual']

export default function Sidebar() {
  const { pathname } = useLocation()

  const secciones = [
    { to: '/', label: 'Inicio', Icon: House },
    { to: '/mi-dinero', label: 'Mi dinero', Icon: Wallet },
    { to: '/historial', label: 'Movimientos', Icon: ArrowLeftRight },
    { to: '/presupuestos', label: 'Presupuestos', Icon: ChartPie },
    { to: '/metas-ahorro', label: 'Metas', Icon: Target },
    {
      to: periodos.includes(pathname) ? pathname : periodos[0],
      label: 'Análisis',
      Icon: ChartNoAxesColumnIncreasing
    },
    { to: '/exportar', label: 'Exportar', Icon: Download },
    { to: '/ajustes', label: 'Ajustes', Icon: Settings },
  ]

  const style = ({ isActive }) => `
    flex min-h-[54px] w-full flex-col
    items-center justify-center gap-1
    rounded-[18px] border px-1 py-2
    text-[11px] leading-tight
    transition-colors
    focus-visible:outline-2
    focus-visible:outline-offset-2
    focus-visible:outline-brand-600
    ${
      isActive
        ? 'border-[#B8DED3] bg-[#DDF3EB] font-semibold text-[#12634D] dark:border-brand-600/40 dark:bg-brand-500/15 dark:text-brand-300'
        : 'border-transparent font-medium text-[#34466B] hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
    }
  `

  return (
    <aside className="sticky top-0 hidden h-dvh w-[108px] shrink-0 items-center justify-center px-3 md:flex">

      <nav
        aria-label="Navegación principal"
        className="flex max-h-[calc(100dvh-32px)] w-full flex-col gap-1 overflow-y-auto rounded-[28px] border border-gray-200/70 bg-white p-1.5 shadow-[0_8px_28px_rgba(26,48,51,0.08)] dark:border-gray-800 dark:bg-gray-900"
      >

        {secciones.map(({ to, label, Icon }) => (
          <NavLink
            key={label}
            to={to}
            end
            className={style}
          >
            <Icon
              size={21}
              strokeWidth={1.65}
              aria-hidden="true"
            />

            <span>{label}</span>
          </NavLink>
        ))}

        {periodos.includes(pathname) && (
          <div className="flex flex-col gap-1 border-t border-gray-200 pt-1 dark:border-gray-700">

            {periodos.map((to, i) => (
              <NavLink
                key={to}
                to={to}
                end
                className={style}
              >
                {i === 0 ? 'Semana' : 'Mes'}
              </NavLink>
            ))}

          </div>
        )}

      </nav>

    </aside>
  )
}
