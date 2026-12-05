import { NavLink } from 'react-router-dom'
import { House, Wallet, CreditCard, ArrowLeftRight } from 'lucide-react'
import { PipoAvatar } from './PipoAvatar'
const links=[['/','Inicio',House],['/mi-dinero','Dinero',Wallet],['/cuentas','Cuentas',CreditCard],['/historial','Movimientos',ArrowLeftRight]]
export default function BottomNav(){
 return <><div className="mf-premium-dock md:hidden"><nav className="mf-mobile-nav" aria-label="Navegación móvil">{links.map(([to,label,Icon])=><NavLink key={to} to={to} end><Icon size={21} strokeWidth={1.9}/><span>{label}</span></NavLink>)}</nav><NavLink to="/pipo" className="mf-pipo-launch" aria-label="Abrir PIPO"><PipoAvatar/></NavLink></div></>
}
