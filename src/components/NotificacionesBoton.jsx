import {Bell} from 'lucide-react'
import {Link} from 'react-router-dom'
import {useAvisoTotal} from '../hooks/useAvisos'
export default function NotificacionesBoton(){
 const {total}=useAvisoTotal()
 return <Link to="/recordatorios?tab=aprobaciones" aria-label={`Avisos, ${total} pendientes`} title="Avisos y aprobaciones" className="relative grid size-9 shrink-0 place-items-center rounded-full bg-[#e4f3ec] text-[#12634D] transition-colors hover:bg-white"><Bell size={18} strokeWidth={1.8}/>{total>0&&<span className="absolute -right-1 -top-1 grid min-w-5 h-5 place-items-center rounded-full border-2 border-white bg-red-500 px-1 text-[9px] font-bold text-white">{total>99?'99+':total}</span>}</Link>
}
