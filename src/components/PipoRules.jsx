import GlacioSelect,{accountOption} from './GlacioSelect'
import CategorySelect from './CategorySelect'
import {confirmDiscard} from '../lib/glacioDialog'
import {useEffect,useState} from 'react'
import {useAndroidBack} from '../lib/useAndroidBack'
import {supabase} from '../lib/supabase'
import {readPipoRules,savePipoRules,validCategories,validPenAccounts,validPipoRule} from '../lib/pipoRules'
import './pipo-rules.css'
const options=[['Yape','ingreso'],['BCP','egreso'],['Plin','ingreso'],['Plin','egreso']]
function Rule({owner,source,type,cats,accounts,ready}){
 const [rule,setRule]=useState(()=>readPipoRules(owner,source,type)),[message,setMessage]=useState('')
 const [saving,setSaving]=useState(false)
 const persisted=readPipoRules(owner,source,type)
 useAndroidBack(saving||JSON.stringify(rule)!==JSON.stringify(persisted),()=>{if(!saving)void confirmDiscard('Tus preferencias sin guardar se perderán.').then(ok=>{if(ok){setRule(persisted);setMessage('')}});return true},25)
 const enabled=source==='Yape'&&type==='ingreso'
 const valid=validPipoRule(rule,cats,accounts,type)
 const update=(k,v)=>{setRule(r=>({...r,[k]:v,quick:false,handsFree:false}));setMessage('')}
 async function save(){
  if(saving)return;setSaving(true)
  try{const {data:{session}}=await supabase.auth.getSession();if(session?.user?.id!==owner||!ready||((rule.quick||rule.handsFree)&&!valid))throw Error('rule');if(rule.category&&!validCategories(cats,type).some(c=>c.id===rule.category))throw Error('category');if(rule.account&&!validPenAccounts(accounts).some(c=>c.id===rule.account))throw Error('account');savePipoRules(owner,rule,source,type);setMessage(enabled?'Preferencias guardadas en este dispositivo.':'Borrador guardado. No activa la detección.')}catch{setMessage('No se pudieron guardar las preferencias.')}finally{setSaving(false)}
 }
 return <details className="mf-bank-card mf-bank-details mf-pipo-rules"><summary><span className="mf-rule-brand-v224" style={{display:'flex',alignItems:'center',gap:12,minWidth:0}}><span aria-hidden="true" style={{width:46,height:46,flex:'0 0 46px',borderRadius:15,display:'grid',placeItems:'center',background:source==='Yape'?'#79228D':source==='BCP'?'#164B9B':'#087A83',color:'#fff'}}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{source==='Yape'?<><rect x="4" y="3" width="16" height="18" rx="4"/><path d="M8 9h8m-8 4h5m-3 5h4"/></>:source==='BCP'?<><path d="m3 9 9-6 9 6H3Zm2 11h14M7 10v7m5-7v7m5-7v7"/><path d="M3 20h18" stroke="#FFB45C"/></>:<><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></>}</svg></span><span style={{flex:1,minWidth:0,display:'grid',gap:4}}><strong style={{fontSize:'1rem',fontWeight:700}}>{source} · {type==='ingreso'?'Ingresos':'Egresos'}</strong><small style={{fontSize:'.78rem',fontWeight:500,opacity:.78}}>{enabled?'Operativo':source==='BCP'?'Experimental':'Borrador'}</small></span><span aria-hidden="true" style={{fontSize:18,opacity:.65}}>⌄</span></span></summary><p>{enabled?'Elige cómo registrar ingresos al pulsar Aceptar.':'Configuración anticipada. Esta entidad aún no registra movimientos reales.'}</p><label>Cuenta predeterminada<GlacioSelect disabled={!ready} value={rule.account||''} onChange={v=>update('account',v)} label="Cuenta" options={[{value:'',label:'Seleccionar'},...validPenAccounts(accounts).map(accountOption)]}/></label><label>Categoría predeterminada<CategorySelect categories={validCategories(cats,type)} value={rule.category||''} onChange={v=>update('category',v)} disabled={!ready}/></label><label className="mf-pipo-rules-toggle"><span><strong>Aprobación rápida</strong><small>{enabled?'Registra al pulsar Aceptar con estas preferencias.':'Disponible cuando se habilite esta entidad.'}</small></span><input type="checkbox" checked={enabled&&!!rule.quick&&valid} disabled={!enabled||!ready||!valid} onChange={e=>{setRule(r=>({...r,quick:e.target.checked}));setMessage('')}}/></label>{enabled&&<label className="mf-pipo-rules-toggle"><span><strong>Manos libres</strong><small>Registra nuevos ingresos Yape al sincronizar con la app abierta y desbloqueada. Requiere cuenta y categoría. Guarda para activar o desactivar.</small></span><input type="checkbox" checked={!!rule.handsFree&&valid} disabled={!ready||(!valid&&!rule.handsFree)} onChange={e=>{setRule(r=>({...r,handsFree:e.target.checked}));setMessage('')}}/></label>}<button type="button" disabled={!ready||saving} onClick={save}>Guardar {enabled?'preferencias':'borrador'}</button>{message&&<p role="status">{message}</p>}</details>
}
function Rules({owner}){
 const [cats,setCats]=useState([]),[accounts,setAccounts]=useState([]),[ready,setReady]=useState(false),[error,setError]=useState('')
 useEffect(()=>{let live=true;Promise.all([supabase.from('categorias').select('id,nombre,tipo,activa,parent_id,icono,icono_ui,color').eq('user_id',owner),supabase.from('cuentas').select('id,nombre,activa,moneda,clase_tarjeta,tipo,color').eq('user_id',owner)]).then(([a,b])=>{if(!live)return;if(a.error||b.error)throw Error('query');setCats(a.data||[]);setAccounts(b.data||[]);setReady(true)}).catch(()=>{if(live)setError('No se pudieron cargar tus categorías y cuentas.')});return()=>{live=false}},[owner])
 return <><h2>Reglas de PIPO</h2>{error&&<p role="alert">{error}</p>}{options.map(([source,type])=><Rule key={source+type} {...{owner,source,type,cats,accounts,ready}}/>)}</>
}
export default function PipoRules({owner}){return owner?<Rules key={owner} owner={owner}/>:null}
