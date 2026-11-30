import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { House, Wallet, CreditCard, ArrowLeftRight } from 'lucide-react'
import PipoPanel, { PipoAvatar } from './PipoPanel'
const links=[['/','Inicio',House],['/mi-dinero','Dinero',Wallet],['/cuentas','Cuentas',CreditCard],['/historial','Movimientos',ArrowLeftRight]]
export default function BottomNav(){
 const [open,setOpen]=useState(false)
 return <><div className="mf-premium-dock md:hidden"><nav className="mf-mobile-nav" aria-label="Navegación móvil">{links.map(([to,label,Icon])=><NavLink key={to} to={to} end><Icon size={21} strokeWidth={1.9}/><span>{label}</span></NavLink>)}</nav><button className="mf-pipo-launch" type="button" aria-label="Abrir PIPO" onClick={()=>setOpen(true)}><PipoAvatar/></button></div>{open&&<PipoPanel onClose={()=>setOpen(false)}/>}</>
}
