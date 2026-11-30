import { Link } from 'react-router-dom'
import { ArrowLeft, Settings } from 'lucide-react'
import NotificacionesBoton from './NotificacionesBoton'
export default function PremiumHeading({ children, home=false, settings=false, extra }) {
  return <div className="mf-premium-heading">
    {!home && <Link className="mf-head-back" to="/" aria-label="Volver a inicio"><ArrowLeft size={19}/></Link>}
    <h1>{children}</h1>
    <div className="mf-head-actions">{extra}<NotificacionesBoton/>{!settings && <Link to="/ajustes" aria-label="Ajustes" title="Ajustes"><Settings size={19}/></Link>}</div>
  </div>
}
