import NotificacionesBoton from './NotificacionesBoton'
import { Link, useLocation } from 'react-router-dom'
import { useRef } from 'react'
import { Bell, Settings, X } from 'lucide-react'
import { useMode } from '../context/ModeContext'
import { useAuth } from '../context/AuthContext'

const titulos = {
  '/': 'Mi balance',
  '/historial': 'Movimientos',
  '/resumen-semanal': 'Análisis',
  '/balance-mensual': 'Análisis',
  '/metas-ahorro': 'Metas',
  '/exportar': 'Exportar',
  '/ajustes': 'Ajustes',
}

export default function Header({ portada = false }) {
  const { pathname } = useLocation()
  const { mode } = useMode()
  const titulo = mode === 'lite' && pathname !== '/ajustes' ? 'Modo Express' : titulos[pathname]

  const { user } = useAuth()
  const nombre = (user?.user_metadata?.display_name || user?.user_metadata?.full_name || '').trim().split(/\s+/)[0]
  const dialogo = useRef(null)
  const boton = 'grid size-11 shrink-0 place-items-center rounded-full bg-white text-brand-900 ring-1 ring-black/10 hover:bg-brand-50 dark:bg-gray-800 dark:text-brand-200'

  return (
    <header className={portada ? 'flex items-center justify-between gap-3' : 'flex items-center justify-between gap-3 px-5 py-3 sm:px-8'}>
      <h1 className="min-w-0 break-words text-xl font-bold tracking-tight sm:text-2xl">
        {portada ? (nombre ? `¡Hola, ${nombre}!` : '¡Hola!') : titulo}
      </h1>
      <div className="flex gap-2">
        {portada ? <NotificacionesBoton/> : <button type="button" className={boton} aria-label="Ver notificaciones" aria-haspopup="dialog" onClick={() => dialogo.current.showModal()}>
          <Bell size={20} aria-hidden="true" />
        </button>}
        {!portada && <Link to="/ajustes" aria-label="Abrir ajustes" className={boton}><Settings size={20} aria-hidden="true" /></Link>}
      </div>
      <dialog ref={dialogo} aria-labelledby="titulo-notificaciones" className="fixed inset-0 m-auto w-[min(92vw,24rem)] rounded-3xl bg-white p-6 text-gray-900 shadow-xl backdrop:bg-black/40 dark:bg-gray-900 dark:text-white">
        <div className="flex items-center justify-between">
          <h2 id="titulo-notificaciones" className="text-lg font-bold">Notificaciones</h2>
          <form method="dialog"><button aria-label="Cerrar notificaciones" className={boton}><X size={18} /></button></form>
        </div>
        <p className="mt-5 text-sm">Aún no tienes notificaciones.</p>
      </dialog>
    </header>
  )
}
