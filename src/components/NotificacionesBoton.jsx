import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function NotificacionesBoton() {
  return <Link to="/recordatorios" aria-label="Ver avisos y recordatorios" title="Avisos y recordatorios" className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e4f3ec] text-[#12634D] transition-colors hover:bg-white"><Bell size={18} strokeWidth={1.8}/></Link>
}
