import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
import {readPipoRules,savePipoRules,validIncomeCategories,validPenAccounts,validPipoRule} from '../lib/pipoRules'
import './pipo-rules.css'

export default function PipoRules({owner}) {
 const [rule,setRule]=useState(()=>readPipoRules(owner)),[cats,setCats]=useState([]),[accounts,setAccounts]=useState([]),[ready,setReady]=useState(false),[message,setMessage]=useState('')
 useEffect(()=>{
  let live=true;setReady(false);setRule(readPipoRules(owner));setCats([]);setAccounts([]);setMessage('')
  if(owner) Promise.all([supabase.from('categorias').select('id,nombre,tipo,activa,parent_id').eq('user_id',owner),supabase.from('cuentas').select('id,nombre,activa,moneda').eq('user_id',owner)]).then(([a,b])=>{if(!live)return;if(a.error||b.error)throw Error('query');setCats(a.data||[]);setAccounts(b.data||[]);setReady(true)}).catch(()=>{if(live)setMessage('No se pudieron cargar tus categorías y cuentas.')})
  return()=>{live=false}
 },[owner])
 const valid=validPipoRule(rule,cats,accounts)
 async function save(){
  try{const {data:{session}}=await supabase.auth.getSession();if(session?.user?.id!==owner)throw Error('session');if(rule.quick&&!valid)throw Error('rule');savePipoRules(owner,rule);setMessage('Preferencias guardadas en este dispositivo.')}catch{setMessage('No se pudieron guardar las preferencias.')}
 }
 if(!owner)return null
 return <><h2>Reglas de PIPO</h2><details className="mf-bank-card mf-bank-details mf-pipo-rules"><summary>Personalizar Yape</summary><p>Elige cómo registrar ingresos cuando pulses Aceptar. No registra nada sin tu acción.</p><label>Cuenta predeterminada<select disabled={!ready} value={rule.account||''} onChange={e=>setRule(r=>({...r,account:e.target.value,quick:false}))}><option value="">Seleccionar</option>{validPenAccounts(accounts).map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label><label>Categoría predeterminada<select disabled={!ready} value={rule.category||''} onChange={e=>setRule(r=>({...r,category:e.target.value,quick:false}))}><option value="">Seleccionar</option>{validIncomeCategories(cats).map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label><label className="mf-pipo-rules-toggle"><span><strong>Aprobación rápida</strong><small>Al pulsar Aceptar en la notificación se abre la app y registra el ingreso con estas preferencias.</small></span><input type="checkbox" checked={!!rule.quick&&valid} disabled={!ready||!valid} onChange={e=>setRule(r=>({...r,quick:e.target.checked}))}/></label><button type="button" disabled={!ready} onClick={save}>Guardar preferencias</button>{message&&<p role="status">{message}</p>}</details></>
}
