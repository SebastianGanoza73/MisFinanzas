import {parseAdvanced,advancedKinds,advancedReceipt,advancedLabel} from './pipoAdvanced.mjs'
// Deterministic, conservative intent parsing. Never execute model-generated commands.
const norm=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
export function limaToday(now=new Date()) {return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
export function parseAction(text,now=new Date()) {
 const advanced=parseAdvanced(text,limaToday(now));if(advanced)return advanced
 let raw=String(text).trim(),q=norm(raw).replace(/[¡!¿?.,]+$/,'').replace(/^pipo[, ]+/, '')
 if(raw.length<=120&&!/\b(no|nunca|si|ejemplo|todas|todos|otra)\b/.test(q)){
 const archive=q.match(/^(?:puedes )?(?:cerrar|cierra|archivar|archiva|borrar|borra|eliminar|elimina) (?:mi |la |una )?(?:tarjeta(?: de credito| de debito)?|cuenta)(?: de)? (.+)$/)
 if(archive)return {kind:'archive',nombre:archive[1].trim()}
 const update=q.match(/^(?:actualiza|modifica|cambia|quiero actualizar) (?:mi |el |un )?presupuesto(?: mensual| general)? (?:a |de )?(?:s\/\s*)?(\d+(?:[.,]\d{1,2})?)(?: soles)?$/)
 if(update)return {kind:'budget',monto:update[1].replace(',','.'),periodo:limaToday(now).slice(0,7)+'-01'}
 }
 // Only a single explicit past-day modifier at the start or end of a movement.
 let offset=0
 const relative=q.match(/^(ayer|anteayer) (.+)$/)||q.match(/^(.+?) (ayer|anteayer)$/)
 if(relative){
  const day=/^(ayer|anteayer)$/.test(relative[1])?relative[1]:relative[2]
  const rest=/^(ayer|anteayer)$/.test(relative[1])?relative[2]:relative[1]
  if(!/^(?:gaste|pague|compre|recibi|me pagaron|me depositaron)\b/.test(rest)||/\b(ayer|anteayer|hoy|manana|pasado|proximo)\b/.test(rest))return null
  offset=day==='ayer'?1:2
  raw=raw.replace(/^(pipo[, ]+)?(?:ayer|anteayer)\s+/i,'$1').replace(/\s+(?:ayer|anteayer)[.!?]*$/i,'')
  q=rest
 }
 if(!q||raw.length>500||/\b(no|nunca|si|cuanto|podria|deberia|ejemplo|simula|hipotetico|transferir|elimina|borra|modifica|actualiza|ayer|anteayer|manana|pasado|proximo|dolares|usd)\b/.test(q)||/\b\d{9,}\b/.test(q))return null
 const nums=[...q.matchAll(/(?<![\d.,])\d+(?:[.,]\d{1,2})?(?![\d.,])/g)]
 const amount=nums.length===1?nums[0][0].replace(',','.'):''
 const date=new Date(Date.parse(limaToday(now)+'T00:00:00Z')-offset*86400000).toISOString().slice(0,10)
 if(/^(?:hoy )?(?:gaste|pague|compre|recibi|me pagaron|me depositaron|(?:registra|anota|agrega|crea|quiero registrar) (?:un |una )?(?:gasto|egreso|ingreso))\b/.test(q)){
  const tipo=/\b(recibi|me pagaron|me depositaron|ingreso)\b/.test(q)?'ingreso':'egreso'
  const account=raw.match(/\b(?:con|por|en|utilic[eé]|us[eé])\s+(Yape|Plin|BCP|BBVA|Interbank|Scotiabank|Falabella|efectivo)\b/i)?.[1]||''
  return {kind:'movement',tipo,monto:amount,descripcion:movementDescription(raw,tipo,account),account,date,rapid:!offset&&!!parseRapidMovement(raw)}
 }
 if(/^(?:quiero (?:crear|agregar|registrar|anadir)|crea|agrega|registra|anade) (?:una? )?(?:tarjeta|cuenta)\b/.test(q)){
  const credit=/\bcredito\b/.test(q),debit=/\bdebito\b/.test(q)
  const bank=raw.match(/\b(Falabella|Yape|Plin|BCP|BBVA|Interbank|Scotiabank|efectivo)\b/i)?.[1]||''
  const name=bank?(norm(bank)==='falabella'&&credit?'CMR Falabella':bank):''
  return {kind:'account',nombre:name,entidad:bank,clase_tarjeta:credit?'credito':debit?'debito':/yape|plin/i.test(bank)?'billetera':norm(bank)==='efectivo'?'efectivo':'bancaria',linea_credito:credit?amount:''}
 }
 if(/^(?:quiero (?:crear|agregar)|crea|agrega) (?:una )?meta\b/.test(q)){
  const label=raw.match(/\bpara\s+(.+?)(?:\s+(?:de|por)\s+\d|[.!?]*$)/i)?.[1]?.trim()||''
  return {kind:'goal',nombre:label.length<=60&&!/\d/.test(label)?label:'',monto_objetivo:amount}
 }
 if(/^(?:quiero crear|crea|establece|define) (?:un )?presupuesto(?: mensual| general)?\b/.test(q)&&! /\b(categoria|delivery|comida|transporte|cuenta)\b/.test(q))return {kind:'budget',monto:amount,periodo:date.slice(0,7)+'-01'}
 return null
}
const amount=(value,optional=false)=>{if(optional&&(value===''||value==null))return null;const s=String(value??'');if(!/^\d+(?:\.\d{1,2})?$/.test(s)||Number(s)<=0||Number(s)>9999999999.99)throw Error('Introduce un importe positivo con hasta dos decimales.');return Number(s)}
const name=(s,max=60)=>{const n=String(s??'').trim();if(!n||n.length>max)throw Error('Revisa el nombre.');return n}
export function actionPayload(action,fields,{categories=[],accounts=[],today=limaToday()}={}) {
 switch(action.kind){
 case 'movement': {
  const category=categories.find(c=>String(c.id)===fields.categoria_id&&c.tipo===action.tipo&&c.activa!==false&&(!c.parent_id||categories.some(p=>p.id===c.parent_id&&p.activa!==false)))
  if(!category)throw Error('Selecciona una categoría activa del tipo correcto.')
  if(fields.cuenta_id&&!accounts.some(c=>String(c.id)===fields.cuenta_id&&c.activa&&c.moneda==='PEN'))throw Error('Selecciona una cuenta activa en soles.')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fields.fecha)||fields.fecha>today||new Date(fields.fecha+'T00:00:00Z').toISOString().slice(0,10)!==fields.fecha)throw Error('Revisa la fecha del movimiento.')
  return {table:'movimientos',data:{tipo:action.tipo,monto:amount(fields.monto),categoria_id:category.id,cuenta_id:fields.cuenta_id||null,descripcion:String(fields.descripcion||'').trim().slice(0,120),comercio:null,fecha:fields.fecha}}
 }
 case 'account': {
  const clase=fields.clase_tarjeta;if(!['credito','debito','bancaria','billetera','efectivo','otros'].includes(clase))throw Error('Selecciona un tipo válido.')
  if(!['PEN','USD'].includes(fields.moneda))throw Error('Moneda inválida.')
  return {table:'cuentas',data:{nombre:name(fields.nombre),entidad:name(fields.entidad||'Otro',80),tipo:({credito:'otros',bancaria:'ahorros'}[clase]||clase),clase_tarjeta:clase,moneda:fields.moneda,color:'#12634D',icono:clase==='billetera'?'smartphone':'wallet',ultimos_digitos:null,marca:null,clase_bancaria:null,dia_pago:null,dia_corte:null,linea_credito:clase==='credito'?amount(fields.linea_credito,true):null,deuda_base:null,deuda_fecha:null,aviso_pago:false}}
 }
 case 'goal':return {table:'metas_ahorro',data:{nombre:name(fields.nombre),monto_objetivo:amount(fields.monto_objetivo),prioridad:'media',fecha_objetivo:null,icono_ui:'savings',color:'#168563'}}
 case 'budget':if(action.periodo!==today.slice(0,7)+'-01')throw Error('El mes cambió. Prepara otro presupuesto.');return {table:'presupuestos_mensuales',data:{periodo:action.periodo,monto:amount(fields.monto)}}
 default:throw Error('Acción no disponible.')
 }
}
export const actionLabel=a=>advancedKinds.includes(a.kind)?advancedLabel(a):({movement:a.tipo==='ingreso'?'Ingreso':'Gasto',account:'Cuenta o tarjeta',goal:'Meta de ahorro',budget:'Presupuesto mensual',archive:'Cerrar cuenta o tarjeta'}[a.kind])
export const actionReceipt=(a,data)=>{if(advancedKinds.includes(a.kind))return advancedReceipt(a,data);if(a.kind==='archive')return `¡Listo! Cerré ${data.nombre} en Glacio. Tus movimientos se conservan. No se ha cancelado ninguna cuenta bancaria.`;if(a.kind==='budget'&&data.updated)return `¡Listo! Actualicé tu presupuesto mensual a S/ ${Number(data.monto).toFixed(2)}.`;if(a.kind==='movement'&&data.descripcion)return `¡Listo! Se guardó tu ${a.tipo==='ingreso'?'ingreso':'gasto'}.\n\n**${data.descripcion.replace(/[\r\n*]/g,' ')}** · **${a.tipo==='ingreso'?'+':'−'}S/ ${Number(data.monto).toFixed(2)}**\n\n${data.fecha||''} · Registro en Glacio. No se ha realizado ninguna operación bancaria.${data.categoryName?`\n\nCategoría: ${String(data.categoryName).replace(/[\r\n]/g,' ')}\nCuenta: ${String(data.accountName||'Sin cuenta asignada').replace(/[\r\n]/g,' ')}`:''}`;const title=actionLabel(a),value=data.monto??data.monto_objetivo??data.linea_credito;return `¡Listo! Se guardó el registro de ${title.toLowerCase()} en Glacio${data.nombre?`: ${data.nombre}`:''}${value!=null?` · ${data.moneda==='USD'?'USD ':'S/ '}${Number(value).toFixed(2)}`:''}. No se ha realizado ninguna operación bancaria.`}

export function movementDescription(raw,tipo,account){
 let s=String(raw).trim().replace(/[,;.]?\s*(?:reg[ií]stralo|an[oó]talo|gu[aá]rdalo)[.!?]*$/i,'').replace(/[,;]?\s*(?:utilic[eé]|us[eé])\s+(?:Yape|Plin|BCP|BBVA|Interbank|Scotiabank|Falabella|efectivo)\s*$/i,'').replace(/^pipo[, ]+/i,'').replace(/^(?:hoy\s+)?(?:gasté|gaste|pagué|pague|compré|compre|recibí|recibi|me pagaron|me depositaron|(?:registra|anota|agrega|crea|quiero registrar) (?:un |una )?(?:gasto|egreso|ingreso))\s*/i,'')
 if(account)s=s.replace(new RegExp('(?:\\s*(?:,|y)\\s*pag[uú][eé]\\s+con|\\s+(?:con|por|en))\\s+'+account+'\\b','i'),'')
 s=s.replace(/(?:por\s+|de\s+)?(?:S\/\s*)?\d+(?:[.,]\d{1,2})?\s*(?:soles)?/i,'').replace(/^\s*(?:en|por|de)\s+/i,'').replace(/[.!?,]+$/,'').trim()
 if(!s)return tipo==='ingreso'?'Ingreso recibido':'Gasto registrado'
 s=s.replace(/\bperifiericos\b/gi,'periféricos').replace(/\bcomputrador(a?)\b/gi,(_,a)=>'computador'+a)
 return (s[0].toUpperCase()+s.slice(1)).slice(0,120)
}
export function accountName(s){return norm(s).replace(/\b(saga|cmr|banco|tarjeta|credito|debito)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
export function duplicateCandidates(kind,data,rows){return rows.filter(r=>kind==='account' ? r.activa!==false&&r.clase_tarjeta===data.clase_tarjeta&&r.moneda===data.moneda&&(accountName(r.nombre)===accountName(data.nombre)||(data.entidad&&norm(data.entidad)!=='otro'&&accountName(r.entidad)===accountName(data.entidad))) : kind==='goal'?norm(r.nombre)===norm(data.nombre):kind==='movement'?r.tipo===data.tipo&&r.fecha===data.fecha&&Math.round(Number(r.monto)*100)===Math.round(Number(data.monto)*100)&&String(r.cuenta_id||'')===String(data.cuenta_id||''):false)}
export function archiveCandidates(name,rows){const exact=rows.filter(r=>r.activa&&norm(r.nombre)===norm(name));return exact.length?exact:rows.filter(r=>r.activa&&accountName(r.nombre)===accountName(name))}

// Rapid registration only for a complete, affirmative, single movement with explicit authorization.
export function parseRapidMovement(text){
 const q=norm(text).replace(/^pipo[, ]+/,'').replace(/[.!]+$/,'').trim()
 const m=q.match(/^(?:hoy )?gaste (?:s\/\s*)?(\d+(?:[.,]\d{1,2})?)(?: soles)? en ([a-z ]{3,100}?)[,;]?\s+(?:con|utilice|use|pague con) (yape|plin|bcp|bbva|interbank|scotiabank|falabella|efectivo)[,;]?\s+(?:registralo|anotalo|guardalo)$/)
 if(!m||/\b(no|nunca|si|quizas|tal vez|otro|otra|o|ayer|manana|dolares|usd|para registrar)\b/.test(q)||!(Number(m[1].replace(',','.'))>0))return null
 return {description:m[2],account:m[3]}
}
export function suggestedCategory(action,categories){
 const q=norm(action.descripcion||'');if(!['ingreso','egreso'].includes(action.tipo))return ''
 const groups=action.tipo==='ingreso'?(/\b(sueldo|salario|nomina)\b/.test(q)?[['sueldo','salario']]:[['otros ingresos']]):/\b(transporte|pasaje|taxi|bus|metro)\b/.test(q)?[['transporte']]:/\b(perif[e]?r[i]?icos|perifiericos|computador[a]?|laptop|teclado|mouse|monitor|tecnologia)\b/.test(q)?[['tecnologia']]:/\b(hamburguesas?|pizza|pollo a la brasa|restaurantes?)\b/.test(q)?[['restaurantes','restaurante'],['comida','alimentacion']]:/\b(comida|alimentacion)\b/.test(q)?[['comida','alimentacion']]:[]
 const eligible=categories.filter(c=>c.tipo===action.tipo&&c.activa!==false&&(!c.parent_id||categories.some(p=>p.id===c.parent_id&&p.activa!==false)))
 for(const names of groups){const matches=eligible.filter(c=>names.includes(norm(c.nombre)));if(matches.length)return matches.length===1?String(matches[0].id):''}
 return ''
}

// An explicit follow-up can reuse only the immediately preceding budget request,
// for the same Lima calendar month. It still opens the normal confirmation card.
export function contextualBudgetAction(text,messages,now=new Date()){
 const q=norm(text).replace(/[.!?]+$/,'')
 const m=q.match(/^(?:mejor )?(?:ponle|dejalo en|cambialo a|ajustalo a) (?:s\/\s*)?(\d+(?:[.,]\d{1,2})?)(?: soles)?$/)
 if(!m||Number(m[1].replace(',','.'))<=0||Number(m[1].replace(',','.'))>9999999999.99)return null
 const last=messages.at(-1),previous=messages.at(-2)
 if(last?.role!=='assistant'||previous?.role!=='user'||!previous.created_at||!/^¡Listo! (?:Creé el límite mensual|Actualicé el límite mensual|Actualicé tu presupuesto mensual)/i.test(last.content))return null
 const date=new Date(previous.created_at);if(!Number.isFinite(date.getTime())||limaToday(date).slice(0,7)!==limaToday(now).slice(0,7))return null
 const action=parseAction(previous.content,date)
 if(!action||!['categoryBudget','budget'].includes(action.kind))return null
 return {...action,monto:m[1].replace(',','.')}
}
