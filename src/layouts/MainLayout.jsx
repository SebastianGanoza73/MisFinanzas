import './cards-layout.css'
import '@fontsource-variable/plus-jakarta-sans'
import './fintech-global.css'
import './mobile-v1.css'
import './pipo-night.css'
import './adaptive-identity.css'
import './native-experience.css'
import {ArrowLeft,Settings} from 'lucide-react'
import NotificacionesBoton from '../components/NotificacionesBoton'
import { NavLink, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import BottomNav from '../components/BottomNav'

export default function MainLayout({ children }) {
  const location = useLocation()
  const settingsScreen = ['/ajustes','/radar-financiero'].includes(location.pathname)

  return (
    <div className={`mf-standard flex min-h-screen bg-[#f8f7f2] dark:bg-gray-950${settingsScreen?' mf-settings-screen':''}`}>
      {/* Sidebar: solo visible en desktop (sm+). En mobile la navegación
          vive en BottomNav, ya no hay drawer de hamburguesa. */}
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {/* key={pathname} fuerza a React a remontar el <main> en cada
            cambio de ruta, así la animación de entrada se dispara cada
            vez en vez de solo la primera carga. pb-24 en mobile deja
            espacio para que el BottomNav fijo no tape el contenido. */}
        <main key={location.pathname} className={`${location.pathname==='/pipo'?'mf-pipo-main':''} mf-standard-main mx-auto w-full max-w-[1440px] flex-1 px-4 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-5 sm:pt-4 sm:pb-24 lg:px-7 lg:pt-4 animate-page-in`}>
          <div className="mf-mobile-tools md:hidden">{location.pathname!=='/'?<NavLink to="/" aria-label="Volver a inicio"><ArrowLeft size={20}/></NavLink>:<span/>}<div>{!['/','/mi-dinero','/historial','/cuentas','/ajustes','/recordatorios'].includes(location.pathname)&&<NotificacionesBoton/>}{location.pathname!=='/ajustes'&&<NavLink to="/ajustes" aria-label="Ajustes"><Settings size={20}/></NavLink>}</div></div>
          {['/resumen-semanal', '/balance-mensual'].includes(location.pathname) && (
            <nav aria-label="Periodo de análisis" className="mb-4 flex gap-1 rounded-2xl bg-white p-1 dark:bg-gray-900 sm:max-w-xs">
              {[['/resumen-semanal', 'Semana'], ['/balance-mensual', 'Mes']].map(([to, label]) => (
                <NavLink key={to} to={to} className={({ isActive }) =>
                  'flex min-h-11 flex-1 items-center justify-center rounded-xl text-sm font-bold ' +
                  (isActive ? 'bg-brand-700 text-white' : '')
                }>{label}</NavLink>
              ))}
            </nav>
          )}
          {children}
        </main>
      </div>
      {location.pathname!=='/pipo'&&!settingsScreen&&<BottomNav />}
    </div>
  )
}
