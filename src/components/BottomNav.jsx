import { PiggyBank } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { House, List, Target, ChartColumn } from 'lucide-react'

const periodos = [
  { to: '/resumen-semanal', label: 'Semana' },
  { to: '/balance-mensual', label: 'Mes' },
]

export default function BottomNav() {
  const { pathname } = useLocation()
  const periodoActual = periodos.find((periodo) => periodo.to === pathname)

  const links = [
    { to: '/', label: 'Inicio', Icon: House },
    { to: '/historial', label: 'Movimientos', Icon: List },
    { to: '/metas-ahorro', label: 'Metas', Icon: Target },
    { to: '/presupuestos', label: 'Límites', Icon: PiggyBank },
    {
      to: periodoActual?.to ?? '/resumen-semanal',
      label: 'Análisis',
      Icon: ChartColumn,
    },
  ]

  return (
    <div
      className="
        fixed inset-x-0 bottom-0 z-40 sm:hidden
        border-t border-gray-200 bg-white
        pb-[env(safe-area-inset-bottom)]
        dark:border-gray-800 dark:bg-gray-900
      "
    >

      <nav aria-label="Navegación principal" className="grid grid-cols-5">
        {links.map(({ to, label, Icon }) => (
          <NavLink
            key={label}
            to={to}
            end
            className="flex min-h-16 flex-col items-center justify-center gap-1"
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full ${
                    isActive
                      ? 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300'
                      : 'text-gray-600 dark:text-gray-300'
                  }`}
                >
                  <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
                </span>

                <span
                  className={`text-xs ${
                    isActive
                      ? 'font-semibold text-brand-700 dark:text-brand-300'
                      : 'text-gray-600 dark:text-gray-300'
                  }`}
                >
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}