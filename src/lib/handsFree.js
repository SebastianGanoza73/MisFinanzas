import {readPipoRules,validPipoRule} from './pipoRules'
let gate=null
export function bindHandsFreeAccess(owner,canAccess){const value={owner,canAccess};gate=value;return ()=>{if(gate===value)gate=null}}
export function eligibleHandsFree(rule,event,now=Date.now()) {
 return rule.handsFree===true && Number.isSafeInteger(rule.since) && Number.isSafeInteger(event.posted) && event.posted>rule.since && event.posted<=now && event.source==='Yape' && event.type==='ingreso' && event.currency==='PEN' && /^\d{1,12}(?:\.\d{1,2})?$/.test(String(event.amount)) && Number(event.amount)>0
}
export async function tryHandsFree({supabase,owner,event,id,token,stillCurrent}) {
 const allowed=()=>stillCurrent()&&!document.hidden&&gate?.owner===owner&&gate.canAccess()
 if(!allowed())return false
 const rule=readPipoRules(owner)
 if(!eligibleHandsFree(rule,event))return false
 const [a,b,r]=await Promise.all([supabase.from('categorias').select('id,nombre,tipo,activa,parent_id').eq('user_id',owner),supabase.from('cuentas').select('id,nombre,activa,moneda').eq('user_id',owner),supabase.from('movimientos_pendientes').select('id,origen,tipo,monto,estado,fecha,clave_origen').eq('user_id',owner).eq('id',id).maybeSingle()])
 if(a.error||b.error||r.error||!r.data||!validPipoRule(rule,a.data||[],b.data||[]))return false
 const row=r.data
 if(row.estado!=='pendiente'||row.origen!=='Yape'||row.tipo!=='ingreso'||row.clave_origen!=='yape:v2:'+event.id||Number(row.monto)!==Number(event.amount)||row.fecha!==event.date)return false
 const latest=readPipoRules(owner)
 if(!allowed()||!eligibleHandsFree(latest,event)||latest.since!==rule.since||latest.account!==rule.account||latest.category!==rule.category)return false
 const response=await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/resolver_pendiente`,{method:'POST',headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({p_id:id,p_aceptar:true,p_categoria:rule.category,p_cuenta:rule.account,p_monto:null,p_comercio:null})})
 if(!response.ok)return false
 const result=await response.json()
 return typeof result==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(result)
}
