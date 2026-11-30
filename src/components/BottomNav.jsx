import {NavLink} from 'react-router-dom'
import {House,Wallet,CreditCard,ArrowLeftRight,LayoutGrid} from 'lucide-react'
const links=[['/','Inicio',House],['/mi-dinero','Dinero',Wallet],['/cuentas','Cuentas',CreditCard],['/historial','Movimientos',ArrowLeftRight],['/ajustes','Más',LayoutGrid]]
export default function BottomNav(){return <nav className="mf-mobile-nav md:hidden" aria-label="Navegación móvil">{links.map(([to,label,Icon])=><NavLink key={to} to={to} end><Icon size={21} strokeWidth={1.8}/><span>{label}</span></NavLink>)}</nav>}
