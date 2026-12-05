import {categoryUndoSnapshot} from './pipoActivity.mjs'
// V4.9: explicit, local drafts only. No model-generated database commands.
const normalize=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
export const advancedKinds=['categoryBudget','reminder','recategorize']
const weekdays=['domingo','lunes','martes','miercoles','jueves','viernes','sabado']
const dateString=d=>d.toISOString().slice(0,10)
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return dateString(d)}
function validDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&dateString(new Date(s+'T12:00:00Z'))===s}
const moneyPattern='(\\d+(?:[.,]\\d{1,2})?)'
export function parseAdvanced(text,today){
 const raw=String(text).trim().replace(/^pipo[, ]+/i,'').replace(/[.!?]+$/,'').trim(),q=normalize(raw)
 if(!raw||raw.length>180||/[;\n?¿]/.test(raw)||/\b(no|nunca|si|ejemplo|simula|hipotetico|dolares|usd|todos|todas|o|y luego|y despues)\b/.test(q))return null
 const budget=new RegExp('^(?:crea|define|establece|actualiza|cambia) (?:un |el |mi )?presupuesto(?: mensual)? (?:de |a )?(?:s/\\s*)?'+moneyPattern+'(?: soles)? (?:para|en) (?:la categoria )?([\\p{L}][\\p{L} -]{0,59})$','iu').exec(raw)
 if(budget)return {kind:'categoryBudget',monto:budget[1].replace(',','.'),categoria:budget[2].trim(),periodo:today.slice(0,7)+'-01'}
 const rec=/^(?:cambia|modifica|mueve|reclasifica) (?:mi |el )?(?:último|ultimo) (gasto|ingreso|movimiento) (?:a|de categoría a|de categoria a) (?:la categoría |la categoria |categoría |categoria )?([\p{L}][\p{L} -]{0,59})$/iu.exec(raw)
 if(rec)return {kind:'recategorize',tipo:normalize(rec[1])==='gasto'?'egreso':normalize(rec[1])==='ingreso'?'ingreso':null,categoria:rec[2].trim()}
 const reminder=/^(?:recuérdame|recuerdame) (pagar|cobrar|hacer|comprar|llamar a|renovar) (.+)$/iu.exec(raw)
 if(reminder){
  const tail=reminder[2],pieces=tail.split(/\s+/)
  for(let i=1;i<pieces.length;i++){
   const when=reminderReply(pieces.slice(i).join(' '),today);if(!when?.date)continue
   let label=pieces.slice(0,i).join(' ').replace(/,$/,'').trim(),monto=''
   const value=/(?:\s+(?:por |de )?(?:S\/\s*)?(\d+(?:[.,]\d{1,2})?)\s*soles)$/iu.exec(label)
   if(value){monto=value[1].replace(',','.');label=label.slice(0,value.index).trim();if(Number(monto)<=0||Number(monto)>9999999999.99)continue}
   if(when.amount!==null&&monto&&Number(when.amount)!==Number(monto))continue
   if(!label||label.length>65||/\d/.test(label)||/\b(cada|mensual|semanal|anual|hoy|manana|pasado|lunes|martes|miercoles|jueves|viernes|sabado|domingo|proximo|este|mes|quizas|tal vez|aproximadamente|y|despues|antes)\b/.test(normalize(label)))continue
   const verb=normalize(reminder[1]);return {kind:'reminder',nombre:reminder[1][0].toUpperCase()+reminder[1].slice(1)+' '+label,tipo:verb==='pagar'?'pago':verb==='cobrar'?'cobro':'otro',monto:when.amount??monto,vencimiento:when.date}
  }
  return null
 }
 return null
}
export function eligibleCategories(categories,tipo){return categories.filter(c=>c.tipo===tipo&&c.activa!==false&&(!c.parent_id||categories.some(p=>String(p.id)===String(c.parent_id)&&p.activa!==false)))}
export function suggestedId(categories,name){const matches=categories.filter(c=>normalize(c.nombre)===normalize(name));return matches.length===1?String(matches[0].id):''}
function positive(v,optional=false){if(optional&&String(v??'')==='')return null;if(!/^\d+(?:\.\d{1,2})?$/.test(String(v))||Number(v)<=0||Number(v)>9999999999.99)throw Error('Introduce un importe positivo con hasta dos decimales.');return Number(v)}
export function advancedPayload(action,fields,{today,categories=[],movement=null}={}){
 if(action.kind==='reminder'){
  const nombre=String(fields.nombre||'').trim(),vencimiento=fields.vencimiento, aviso=Number(fields.aviso_dias)
  if(!nombre||nombre.length>80||!validDate(vencimiento)||vencimiento<today||!['pago','cobro','otro'].includes(fields.tipo)||![0,1,3,7].includes(aviso))throw Error('Revisa el nombre, fecha, tipo y anticipación del aviso.')
  return {nombre,tipo:fields.tipo,monto:positive(fields.monto,true),moneda:'PEN',frecuencia:'unico',vencimiento,dia_ancla:Number(vencimiento.slice(8)),aviso_dias:aviso,nota:''}
 }
 if(!['categoryBudget','recategorize'].includes(action.kind))throw Error('Acción no disponible.')
 if(action.kind==='recategorize'&&(!movement||!['egreso','ingreso'].includes(movement.tipo)||action.tipo&&movement.tipo!==action.tipo))throw Error('No hay un movimiento válido para cambiar.')
 const tipo=action.kind==='categoryBudget'?'egreso':movement.tipo
 const cat=eligibleCategories(categories,tipo).find(c=>String(c.id)===String(fields.categoria_id))
 if(!cat)throw Error('Selecciona una categoría activa del tipo correcto.')
 if(action.kind==='categoryBudget'){
  if(action.periodo!==today.slice(0,7)+'-01')throw Error('Cambió el mes. Inicia una nueva acción.')
  return {periodo:action.periodo,categoria_id:cat.id,monto:positive(fields.monto)}
 }
 if(String(movement.categoria_id)===String(cat.id))throw Error('El movimiento ya tiene esa categoría.')
 return {categoria_id:cat.id}
}
export const advancedLabel=a=>({categoryBudget:'Presupuesto por categoría',reminder:'Nuevo recordatorio',recategorize:'Cambiar categoría'}[a.kind])
const clean=s=>String(s??'').replace(/[\r\n*]/g,' ')
export function advancedReceipt(a,d){
 if(d.noChange)return `Tu último ${d.tipo==='ingreso'?'ingreso':'gasto'} de S/ ${Number(d.monto).toFixed(2)} ya pertenece a ${clean(d.categoryName)}. No hice ningún cambio.`
 if(a.kind==='categoryBudget')return `¡Listo! ${d.updated?'Actualicé':'Creé'} el límite mensual de ${clean(d.categoryName)} a S/ ${Number(d.monto).toFixed(2)} en Glacio.`
 if(a.kind==='reminder')return `¡Listo! Guardé el recordatorio «${clean(d.nombre)}» para el ${d.vencimiento.split('-').reverse().join('/')}. Puedes revisarlo en Avisos. No se ha realizado ningún pago.`
 return `¡Listo! Cambié la categoría de «${clean(d.description)}» a ${clean(d.categoryName)}. El importe, fecha y cuenta se conservan.`
}
// Compare the exact reviewed data before writing. All reads and writes are owner scoped.
const checked=async q=>{const r=await q;if(r.error)throw Error('No pude verificar o guardar la operación. Revisa Glacio antes de reintentar.');return r.data}
export async function loadAdvancedOptions(db,owner,a){
 if(a.kind==='reminder')return {categories:[],movement:null}
 const categories=await checked(db.from('categorias').select('id,nombre,tipo,activa,parent_id,icono,icono_ui,color').eq('user_id',owner).limit(1000))
 if(categories.length>=1000)throw Error('Demasiadas categorías para verificar aquí. Usa la pantalla correspondiente.')
 let movement=null
 if(a.kind==='recategorize'){
  let q=db.from('movimientos').select('id,tipo,monto,fecha,created_at,categoria_id,cuenta_id,descripcion,comercio').eq('user_id',owner)
  if(a.tipo)q=q.eq('tipo',a.tipo)
  const rows=await checked(q.order('fecha',{ascending:false}).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1));movement=rows[0]||null
  if(!movement)throw Error('No encontré movimientos para cambiar.')
 }
 return {categories,movement}
}
export async function prepareAdvanced(db,owner,a,f,today,initialMovement=null){
 const {categories,movement}=await loadAdvancedOptions(db,owner,a)
 if(a.kind==='recategorize'&&JSON.stringify(movement)!==JSON.stringify(initialMovement))throw Error('El último movimiento cambió. Cancela y vuelve a solicitar la acción.')
 const data=advancedPayload(a,f,{today,categories,movement}),categoryName=categories.find(c=>String(c.id)===String(data.categoria_id))?.nombre||''
 let previous=null,config=null
 if(a.kind==='categoryBudget'){
  // Do not initialize/renew budgets implicitly: existing screen owns that workflow.
  const cfg=await checked(db.from('presupuestos_config').select('dinamico,renovar').eq('user_id',owner).eq('periodo',data.periodo).maybeSingle())
  if(!cfg)throw Error('Abre Presupuestos primero para inicializar el mes y vuelve a intentarlo.');config=cfg
  previous=await checked(db.from('presupuestos_categorias').select('monto').eq('user_id',owner).eq('periodo',data.periodo).eq('categoria_id',data.categoria_id).maybeSingle())
 }else if(a.kind==='reminder'){
  const rows=await checked(db.from('recordatorios').select('id,nombre').eq('user_id',owner).eq('vencimiento',data.vencimiento).eq('activo',true).limit(1000))
  if(rows.length>=1000||rows.some(r=>normalize(r.nombre)===normalize(data.nombre)))throw Error('Ya existe un recordatorio similar para ese día, o no pude descartar duplicados. Revisa Avisos.')
 }
 return {data,previous,movement,categoryName,config}
}
export async function commitAdvanced(db,owner,a,f,today,initialMovement,review,isActive=()=>true){
 const fresh=await prepareAdvanced(db,owner,a,f,today,initialMovement)
 if(JSON.stringify(fresh)!==JSON.stringify(review))throw Error('Los datos cambiaron. Cancela y vuelve a revisar la operación.')
 const {data,previous,movement,categoryName}=fresh
 const session=await db.auth.getSession();if(session.error||session.data?.session?.user?.id!==owner||!isActive())throw Error('La sesión o conversación cambió. No se guardó la operación.')
 if(a.kind==='categoryBudget'){
  const base=db.from('presupuestos_categorias')
  const q=previous?base.update({monto:data.monto}).eq('user_id',owner).eq('periodo',data.periodo).eq('categoria_id',data.categoria_id).eq('monto',previous.monto):base.insert({...data,user_id:owner})
  const saved=await checked(q.select('monto').single());if(!saved||Number(saved.monto)!==data.monto)throw Error('No se confirmó el cambio. Revisa Presupuestos.')
  return {...data,categoryName,updated:!!previous}
 }
 if(a.kind==='reminder'){
  const saved=await checked(db.from('recordatorios').insert({...data,user_id:owner,activo:true,completado:false}).select('id').single());if(!saved?.id)throw Error('No se confirmó el recordatorio. Revisa Avisos.')
  return data
 }
 let q=db.from('movimientos').update(data).eq('user_id',owner).eq('id',movement.id).eq('tipo',movement.tipo).eq('fecha',movement.fecha).eq('monto',movement.monto)
 for(const key of ['categoria_id','cuenta_id','descripcion','comercio','created_at'])q=movement[key]==null?q.is(key,null):q.eq(key,movement[key])
 const saved=await checked(q.select('id,categoria_id').single());if(!saved||String(saved.categoria_id)!==String(data.categoria_id))throw Error('No se confirmó el cambio. Revisa Movimientos.')
 return {...data,categoryName,description:movement.comercio||movement.descripcion||'Movimiento',undo:categoryUndoSnapshot(movement,data.categoria_id)}
}

// Resolve only unambiguous missing reminder dates; no LLM-generated writes.
export function pendingReminder(text,today){
 const raw=String(text).trim().replace(/[.!]+$/,'').trim()
 if(parseAdvanced(raw,today)||/\b(hoy|mañana|manana|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|cada|mensual|semanal|anual)\b/iu.test(raw)||/\d{4}-\d{2}-\d{2}/.test(raw))return null
 const probe=parseAdvanced(raw+' hoy',today)
 return probe?.kind==='reminder'?raw:null
}
// Parse only explicit, unambiguous date/amount replies in Spanish. Never infer a write from arbitrary prose.
const months=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre']
export function reminderReply(reply,today){
 if(!validDate(today))return null
 let q=normalize(reply).replace(/[.!]+$/,'').trim()
 if(!q||q.length>180||/[;\n?¿]/.test(q)||/\b(no|nunca|quizas|tal vez|cada|o|aproximadamente|como|dolares|usd)\b/.test(q))return null
 q=q.replace(/^(?:si[, ]+|para\s+|ponlo\s+para\s+|que sea\s+)+/,'')
 const amt='(\\d+(?:[.,]\\d{1,2})?)'
 const money=new RegExp('(?:^|[ ,]+)(?:(?:y\\s+)?(?:el\\s+)?(?:monto|onto|importe|precio|costo)\\s*(?:es|de|sera|:)?\\s*|(?:y\\s+)?(?:son|por|de|ponle|cuesta)\\s+)?(?:s/\\s*)?'+amt+'\\s*(?:soles|sol|lucas)\\s*$','i')
 let amount=null;const m=money.exec(q)||new RegExp('(?:^|[ ,]+)(?:(?:y\\s+)?(?:el\\s+)?(?:monto|onto|importe)\\s*(?:es|de|sera|:)?\\s*|(?:y\\s+)?(?:son|ponle)\\s+)'+amt+'$','i').exec(q)
 if(m){amount=m[1].replace(',','.');if(Number(amount)<=0||Number(amount)>9999999999.99)return null;q=q.slice(0,m.index).replace(/[,\s]+$/,'').trim()}
 // An amount-only answer can be retained while the date is still missing.
 if(!q)return amount===null?null:{date:null,amount}
 q=q.replace(/^(?:para\s+)?(?:el\s+)?/,'').trim()
 let date=null
 if(q==='hoy')date=today
 else if(q==='manana')date=addDays(today,1)
 else if(q==='pasado manana')date=addDays(today,2)
 else if(/^\d{4}-\d{2}-\d{2}$/.test(q))date=q
 else {
  const dayName=q.replace(/^(?:este|proximo)\s+/,'')
  if(weekdays.includes(dayName)){const base=new Date(today+'T12:00:00Z').getUTCDay(),delta=(weekdays.indexOf(dayName)-base+7)%7;date=addDays(today,delta||7)}
  else {
   const d=/^(\d{1,2})\s+de\s+([a-z]+)(?:\s+(?:de|del)\s+(\d{4}))?$/.exec(q)
   const slash=/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(q)
   if(d||slash){const day=Number((d||slash)[1]),month=d?months.indexOf(d[2].replace('setiembre','septiembre'))+1:Number(slash[2]);const year=Number((d||slash)[3]||today.slice(0,4));if(month<1||month>12||day<1||day>31)return null;date=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;if(!validDate(date))return null;if(!(d||slash)[3]&&date<today){date=`${year+1}${date.slice(4)}`}}
  }
 }
 if(!date||!validDate(date)||date<today)return null
 return {date,amount}
}
export function completeReminder(pending,reply,today,retainedAmount=null){
 const parts=reminderReply(reply,today);if(!parts?.date)return null
 const base=parseAdvanced(pending+' hoy',today);if(base?.kind!=='reminder')return null
 return {...base,vencimiento:parts.date,monto:parts.amount??retainedAmount??base.monto}
}
export function sameCategory(action,fields,options){
 const m=options.movement
 if(action.kind!=='recategorize'||!m||!fields.categoria_id||String(m.categoria_id)!==String(fields.categoria_id))return null
 const category=eligibleCategories(options.categories,m.tipo).find(c=>String(c.id)===String(fields.categoria_id))
 return category?{noChange:true,tipo:m.tipo,monto:m.monto,categoryName:category.nombre}:null
}
export const reminderPermissionKey=owner=>`glacio:pipo:auto-reminders:${owner}`
export function mayAutoReminder(action,review,enabled,edited){
 return enabled&&!edited&&action.kind==='reminder'&&!!review?.data&&review.data.frecuencia==='unico'&&review.data.nombre===action.nombre&&review.data.vencimiento===action.vencimiento&&review.data.tipo===action.tipo&&Number(review.data.monto||0)===Number(action.monto||0)&&review.data.aviso_dias===1
}
