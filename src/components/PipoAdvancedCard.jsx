import {GlacioField} from './GlacioSelect'
import {useEffect,useRef,useState} from 'react'
import {ShieldCheck,CalendarClock,ChartPie,Tags,Pencil,X} from 'lucide-react'
import {supabase} from '../lib/supabase'
import {limaToday} from '../lib/pipoActions.mjs'
import {advancedLabel,eligibleCategories,suggestedId,loadAdvancedOptions,prepareAdvanced,commitAdvanced,sameCategory,mayAutoReminder,reminderPermissionKey} from '../lib/pipoAdvanced.mjs'
import CategorySelect from './CategorySelect'
import './pipo-smart.css'
const soles=n=>`S/ ${Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}`
const permitted=owner=>{try{return !!owner&&localStorage.getItem(reminderPermissionKey(owner))==='1'}catch{return false}}
const date=s=>s?new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T12:00:00Z')):''
export default function PipoAdvancedCard({action,owner,onSaved,onCancel,autoReminders=false}){
 const [fields,setFields]=useState({...action,categoria_id:'',aviso_dias:'1'}),[options,setOptions]=useState({categories:[],movement:null}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[review,setReview]=useState(null),[attempted,setAttempted]=useState(false),[editing,setEditing]=useState(false)
 const alive=useRef(false),lock=useRef(false),edited=useRef(false),autoTried=useRef(false),noOpDone=useRef(false)
 const reminder=action.kind==='reminder',budget=action.kind==='categoryBudget',move=options.movement
 const categories=eligibleCategories(options.categories,budget?'egreso':move?.tipo)
 const set=(key,value)=>{edited.current=true;setFields(f=>({...f,[key]:value}));setReview(null);setError('')}
 useEffect(()=>{alive.current=true;let active=true;(async()=>{try{
  const o=await loadAdvancedOptions(supabase,owner,action);if(!active)return
  const eligible=eligibleCategories(o.categories,budget?'egreso':o.movement?.tipo), f={...action,categoria_id:suggestedId(eligible,action.categoria),aviso_dias:'1'}
  setOptions(o);setFields(f)
  const noop=sameCategory(action,f,o)
  if(noop){const session=await supabase.auth.getSession();if(!active)return;if(session.error||session.data?.session?.user?.id!==owner)throw Error('La sesión cambió.');const fresh=await loadAdvancedOptions(supabase,owner,action);if(!active)return;if(JSON.stringify(fresh.movement)!==JSON.stringify(o.movement)||!sameCategory(action,f,fresh))throw Error('El movimiento cambió. Solicita la operación otra vez.');setReview({noChange:sameCategory(action,f,fresh)});return}
  if(!reminder&&!f.categoria_id){setEditing(true);return}
  const next=await prepareAdvanced(supabase,owner,action,f,limaToday(),o.movement);if(active)setReview(next)
 }catch(e){if(active){setError(e.message);setEditing(true)}}finally{if(active)setLoading(false)}})();return()=>{active=false;alive.current=false}},[action,owner,budget,reminder])
 async function save(automatic=false){
  if(lock.current||loading||attempted||!review||review.noChange)return
  if(automatic&&(!mayAutoReminder(action,review,autoReminders,edited.current)||!permitted(owner)))return
  lock.current=true;setBusy(true);setError('');setAttempted(true)
  try{const saved=await commitAdvanced(supabase,owner,action,fields,limaToday(),move,review,()=>alive.current&&(!automatic||permitted(owner))); if(alive.current)await onSaved(saved)}
  catch(e){if(alive.current)setError(e.message||'No se confirmó el guardado.')}
  finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 useEffect(()=>{if(loading||busy||attempted||editing||!review)return;if(review.noChange){if(noOpDone.current)return;noOpDone.current=true;setBusy(true);Promise.resolve(onSaved(review.noChange)).finally(()=>{if(alive.current)setBusy(false)});return}if(!autoTried.current&&mayAutoReminder(action,review,autoReminders,edited.current)){autoTried.current=true;void save(true)}},[review,loading,busy,attempted,editing,autoReminders])
 async function submit(e){e.preventDefault();if(lock.current||loading||attempted)return;if(!editing&&review){await save();return}lock.current=true;setBusy(true);setError('');try{
  const session=await supabase.auth.getSession();if(session.error||session.data?.session?.user?.id!==owner||!alive.current)throw Error('La sesión cambió. Abre PIPO de nuevo.')
  const next=await prepareAdvanced(supabase,owner,action,fields,limaToday(),move);if(alive.current){setReview(next);setEditing(false)}
 }catch(e){if(alive.current)setError(e.message)}finally{lock.current=false;if(alive.current)setBusy(false)}}
 const input=(key,label,props={})=><label>{label}<input {...props} value={fields[key]??''} onChange={e=>set(key,e.target.value)}/></label>
 const Icon=reminder?CalendarClock:budget?ChartPie:Tags
 const previous=review?.previous, data=review?.data
 return <form className="mf-pipo-action mf-smart-action" aria-label={advancedLabel(action)} onSubmit={submit}>
  <div className="mf-smart-heading"><span className="mf-smart-icon"><Icon size={19}/></span><div><strong>{advancedLabel(action)}</strong><p>{loading?'Comprobando tus datos…':editing?'Ajusta únicamente lo necesario.':'Preparé esta operación para ti.'}</p></div></div>
  {review?.noChange?<p role="status">Ese movimiento ya tiene la categoría solicitada. No hay nada que cambiar.</p>:null}
  {!editing&&data&&<div className="mf-smart-summary">
   {budget?<><p>{review.categoryName} · {new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(data.periodo+'T12:00:00Z'))}</p><b>{soles(data.monto)}</b>{previous&&<p>Anterior: {soles(previous.monto)}</p>}{review.config?.dinamico&&<p>Puede cambiar tu presupuesto dinámico.</p>}{review.config?.renovar&&<p>Renovación mensual activa.</p>}</>:reminder?<><strong>{data.nombre}</strong><p>{date(data.vencimiento)} · {data.aviso_dias?`Aviso ${data.aviso_dias} día(s) antes`:'Aviso el mismo día'}</p>{data.monto!=null&&<b>{soles(data.monto)}</b>}<p>Una sola vez · {data.tipo==='pago'?'Pago':data.tipo==='cobro'?'Cobro':'Otro'}</p></>:<><strong>{move.comercio||move.descripcion||'Movimiento'}</strong><p>{move.tipo==='ingreso'?'+':'−'} {soles(move.monto)} · {date(move.fecha)}</p><p>{options.categories.find(c=>String(c.id)===String(move.categoria_id))?.nombre||'Sin categoría'} → <strong>{review.categoryName}</strong></p><p>Importe, fecha y cuenta sin cambios.</p></>}
  </div>}
  {editing&&<fieldset disabled={busy||loading||attempted}>
   {reminder?<>{input('nombre','Recordatorio',{required:true,maxLength:80})}<label>Tipo<GlacioField value={fields.tipo} onChange={e=>set('tipo',e.target.value)}><option value="pago">Pago</option><option value="cobro">Cobro</option><option value="otro">Otro</option></GlacioField></label>{input('vencimiento','Fecha',{type:'date',required:true,min:limaToday()})}{input('monto','Monto opcional (S/)',{type:'number',min:'0.01',step:'0.01',max:'9999999999.99'})}<label>Avisar con anticipación<GlacioField value={fields.aviso_dias} onChange={e=>set('aviso_dias',e.target.value)}>{[0,1,3,7].map(n=><option key={n} value={n}>{n?`${n} día(s) antes`:'El mismo día'}</option>)}</GlacioField></label></>:<><label>{budget?'Categoría de gasto':'Nueva categoría'}<CategorySelect required categories={categories} value={fields.categoria_id} onChange={v=>set('categoria_id',v)}/></label>{budget&&<>{input('monto','Límite (S/)',{type:'number',min:'0.01',step:'0.01',max:'9999999999.99',required:true})}</>}</>}
  </fieldset>}
  {error&&<p role="alert">{error}</p>}{attempted&&error&&<small>Comprueba tus registros antes de repetir esta operación.</small>}
  {!review?.noChange&&<div className="mf-smart-buttons"><button type="submit" disabled={loading||busy||attempted||(!editing&&!review)}>{busy?'Comprobando…':editing?'Ver resumen':'Confirmar'}</button>{!editing&&<button type="button" aria-label="Editar operación" title="Editar" disabled={loading||busy||attempted} onClick={()=>{edited.current=true;setEditing(true);setError('')}}><Pencil size={17}/></button>}<button type="button" aria-label="Cancelar operación" title="Cancelar" disabled={busy} onClick={onCancel}><X size={18}/></button></div>}
  <small><ShieldCheck size={14}/> {reminder&&autoReminders?'Recordatorios automáticos autorizados · No realiza pagos.':'Solo registros en Glacio · Sin operaciones bancarias.'}</small>
 </form>
}
