import ModalOverlayPortal from './ModalOverlayPortal'
import {useState} from 'react'
import {ChevronLeft,ChevronRight,X} from 'lucide-react'
import {getFechaLocal} from '../lib/formatters'
export default function CalendarioExpress({value,onChange,onClose}){
 const today=getFechaLocal(),[month,setMonth]=useState(value.slice(0,7)),[y,m]=month.split('-').map(Number)
 const move=n=>setMonth(getFechaLocal(new Date(y,m-1+n,1)).slice(0,7))
 const pick=d=>{onChange(d);onClose()}
 return <ModalOverlayPortal onBack={onClose}><div className="express-overlay" onClick={onClose}><section className="express-calendar" role="dialog" aria-modal="true" aria-label="Elegir fecha" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape')onClose()}}><div className="express-section-title"><strong>Elegir fecha</strong><button onClick={onClose} aria-label="Cerrar"><X/></button></div><div className="express-quick"><button onClick={()=>pick(today)}>Hoy</button><button onClick={()=>{const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-1);pick(getFechaLocal(d))}}>Ayer</button></div><div className="express-section-title"><button onClick={()=>move(-1)} aria-label="Mes anterior"><ChevronLeft/></button><strong>{new Date(y,m-1,1).toLocaleDateString('es-PE',{month:'long',year:'numeric'})}</strong><button onClick={()=>move(1)} aria-label="Mes siguiente"><ChevronRight/></button></div><div className="express-calendar-grid">{['L','M','X','J','V','S','D'].map(d=><span key={d}>{d}</span>)}{Array.from({length:(new Date(y,m-1,1).getDay()+6)%7},(_,i)=><span key={'b'+i}/>)}{Array.from({length:new Date(y,m,0).getDate()},(_,i)=>{const d=month+'-'+String(i+1).padStart(2,'0');return <button key={d} aria-pressed={d===value} onClick={()=>pick(d)}>{i+1}</button>})}</div><small>Selecciona el día que deseas consultar.</small></section></div></ModalOverlayPortal>
}
