import CategorySelect from '../components/CategorySelect'
import {confirmDiscard} from '../lib/glacioDialog'
import {useState,useEffect,useCallback} from 'react'
import {useAndroidBack} from '../lib/useAndroidBack'
import {BellRing,ArrowUpRight,ArrowDownLeft,CheckCircle2,CalendarClock} from 'lucide-react'
import {supabase} from '../lib/supabase'
import {useAuth} from '../context/AuthContext'
import {avisosActualizados} from '../hooks/useAvisos'
import {formatMoney} from '../lib/formatters'

function Confirmar({r,cats,onDone}){
 const [cat,setCat]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[open,setOpen]=useState(false)
 useAndroidBack(open||busy,()=>{if(!busy)void confirmDiscard('La revisión se cerrará sin registrar el movimiento.').then(ok=>{if(ok)setOpen(false)});return true},15)
 const options=cats.filter(c=>c.tipo===r.tipo&&c.activa&&(!c.parent_id||cats.some(p=>p.id===c.parent_id&&p.activa)))
 async function resolver(accept){
  if(busy||accept&&!cat)return
  setBusy(true);setError('')
  try{
   const {error}=await supabase.rpc('resolver_pendiente',{p_id:r.id,p_aceptar:accept,p_categoria:accept?cat:null,p_cuenta:null,p_monto:accept?Number(r.monto):null,p_comercio:accept?r.comercio:null})
   if(error)throw error
   const archive=await supabase.rpc('archivar_movimiento_aviso_v3',{p_id:r.id,p_archivar:true})
   avisosActualizados();await onDone((accept?'Movimiento registrado.':'Movimiento rechazado.')+(archive.error?' No se pudo archivar en el historial.':''))
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 const Icon=r.tipo==='egreso'?ArrowUpRight:ArrowDownLeft
 return <article className="ex-notice-item"><div className="ex-notice-line"><span className="ex-notice-icon"><Icon size={22}/></span><div><strong>{r.tipo==='egreso'?'¿Realizaste este gasto?':'¿Recibiste este dinero?'}</strong><small>{r.comercio}</small></div><strong>{formatMoney(r.monto)}</strong></div>{open&&<label className="ex-category">Elige una categoría<CategorySelect categories={options} value={cat} onChange={setCat}/></label>}{error&&<p role="alert" className="express-error">{error}</p>}<div className="ex-confirm"><button disabled={busy} onClick={()=>resolver(false)}>No, rechazar</button><button disabled={busy||open&&!cat} onClick={()=>open?resolver(true):setOpen(true)}>{busy?'Procesando…':open?'Confirmar':'Sí, registrar'}</button></div></article>
}
export default function AvisosExpress(){
 const {user}=useAuth(),uid=user?.id
 const [rows,setRows]=useState([]),[events,setEvents]=useState([]),[cats,setCats]=useState([]),[rem,setRem]=useState([]),[error,setError]=useState(''),[msg,setMsg]=useState(''),[loading,setLoading]=useState(true),[page,setPage]=useState(0),[more,setMore]=useState(false),[ep,setEp]=useState(0),[emore,setEmore]=useState(false)
 const load=useCallback(async()=>{if(!uid)return;try{const [a,b,c,d]=await Promise.all([supabase.from('movimientos_pendientes').select('*').eq('user_id',uid).eq('estado','pendiente').order('created_at',{ascending:false}).order('id').range(page*5,page*5+5),supabase.rpc('listar_avisos_v3',{p_archivados:false,p_offset:ep*5}),supabase.from('categorias').select('id,nombre,tipo,activa,parent_id,icono,icono_ui,color').eq('user_id',uid),supabase.from('recordatorios').select('id,nombre,vencimiento,monto,moneda').eq('user_id',uid).eq('activo',true).eq('completado',false).order('vencimiento').limit(3)]);if(a.error||b.error||c.error||d.error)throw a.error||b.error||c.error||d.error;setRows(a.data.slice(0,5));setMore(a.data.length>5);setEvents(b.data.slice(0,5));setEmore(b.data.length>5);setCats(c.data);setRem(d.data);setError('');if(!a.data.length&&page>0)setPage(p=>p-1);if(!b.data.length&&ep>0)setEp(p=>p-1)}catch(e){setError(e.message)}finally{setLoading(false)}},[uid,page,ep])
 useEffect(()=>{load();const t=setInterval(load,30000);return()=>clearInterval(t)},[load])
 async function hide(id){const {error}=await supabase.rpc('gestionar_aviso_v3',{p_id:id,p_accion:'archivar'});if(error)setError(error.message);else await load()}
 return <div className="ex-notices"><header className="express-hero"><div className="express-top"><h1>Mis avisos</h1><BellRing size={26}/></div><p>Revisa lo que necesita tu atención.</p></header>{error&&<p role="alert" className="express-error">{error}</p>}{msg&&<p role="status" className="ex-feedback">{msg}</p>}<section className="express-panel"><h2>Por confirmar</h2>{loading?<p>Cargando…</p>:rows.length?rows.map(r=><Confirmar key={r.id} r={r} cats={cats} onDone={async m=>{setMsg(m);await load()}}/>):!error&&<div className="ex-notice-line"><CheckCircle2 size={24}/><span>No tienes movimientos pendientes.</span></div>}{(page>0||more)&&<div className="express-pages"><button disabled={!page} onClick={()=>setPage(p=>p-1)}>Anterior</button><button disabled={!more} onClick={()=>setPage(p=>p+1)}>Ver más</button></div>}</section><section className="express-panel"><h2>Otros avisos</h2>{rem.map(r=><div key={r.id} className="ex-notice-line"><CalendarClock size={22}/><div><strong>{r.nombre}</strong><small>Pago: {new Date(r.vencimiento+'T12:00:00').toLocaleDateString('es-PE')}</small></div></div>)}{events.map(e=><div key={e.id} className="ex-notice-item"><div className="ex-notice-line"><BellRing size={22}/><div><strong>{e.titulo}</strong><small>{e.cuerpo}</small></div></div><button className="ex-hide" onClick={()=>hide(e.id)}>Entendido</button></div>)}{!loading&&!rem.length&&!events.length&&<p>No tienes otros avisos.</p>}{(ep>0||emore)&&<div className="express-pages"><button disabled={!ep} onClick={()=>setEp(p=>p-1)}>Anterior</button><button disabled={!emore} onClick={()=>setEp(p=>p+1)}>Ver más</button></div>}</section></div>
}
