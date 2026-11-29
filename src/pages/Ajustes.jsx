import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Download, Tags } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useMode } from '../context/ModeContext'
import CategoriasModal from '../components/CategoriasModal'
import InstallPwaButton from '../components/InstallPwaButton'

const panel = 'rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900'
const fila = 'flex min-h-12 w-full items-center gap-3 text-left text-sm font-semibold'
const selector = 'rounded-xl border border-gray-200 bg-transparent p-2 dark:border-gray-700 dark:bg-gray-900'

export default function Ajustes() {
  const { user, signOut } = useAuth()
  const { mode, toggleMode } = useMode()
  const { theme, changeTheme } = useTheme()
  const [categorias, setCategorias] = useState(false)
  const navigate = useNavigate()
  const enlaceAndroid = import.meta.env.VITE_ANDROID_DOWNLOAD_URL

  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <Link to="/" className="flex min-h-11 w-fit items-center gap-2 text-sm font-semibold"><ArrowLeft size={18} />Volver a inicio</Link>
      <section className="rounded-3xl bg-brand-800 p-6 text-white">
        <h2 className="mb-1 text-lg font-bold">{user?.user_metadata?.display_name || 'Mi cuenta'}</h2>
        <p className="break-words text-sm text-brand-100">{user?.email}</p>
      </section>
      <section className={panel}>
        <h2 className="mb-3 font-bold">Preferencias</h2>
        <label className={fila}>Apariencia
          <select className={selector + ' ml-auto'} value={theme} onChange={e => changeTheme(e.target.value)}>
            <option value="system">Sistema</option><option value="light">Claro</option><option value="dark">Oscuro</option>
          </select>
        </label>
        <label className={fila}>Modo de uso
          <select className={selector + ' ml-auto'} value={mode} onChange={() => { toggleMode(); navigate('/') }}>
            <option value="estandar">Estándar</option><option value="lite">Express</option>
          </select>
        </label>
      </section>
      <section className={panel}>
        <h2 className="font-bold">Organización</h2>
        <button className={fila} onClick={() => setCategorias(true)}><Tags size={18} />Gestionar categorías</button>
        {mode !== 'lite' && <Link className={fila} to="/exportar"><Download size={18} />Exportar movimientos a Excel</Link>}
      </section>
      <section className={panel}>
        <h2 className="mb-3 font-bold">Aplicación</h2>
        {enlaceAndroid && <a className={fila} href={enlaceAndroid}><Download size={18} />Descargar para Android</a>}
        <InstallPwaButton />
      </section>
      <button className={panel + ' text-left font-semibold text-red-700 dark:text-red-400'} onClick={signOut}>Cerrar sesión</button>
      {categorias && <CategoriasModal onClose={() => setCategorias(false)} />}
    </div>
  )
}
