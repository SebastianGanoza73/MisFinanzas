// Local read-only financial tools. All requests use the verified user's JWT and RLS.
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[¿?¡!.,]/g,'').trim().replace(/\s+/g,' ')
export function financeIntent(text){
 const q=normalize(text)
 if(/\b(registra|crea|agrega|borra|elimina|modifica|transfiere|paga|actualiza|quiero crear|quiero registrar)\b/.test(q))return null
 if(/\b(si gano|si gasto|gano|ganara|supongamos|podria|hipotetico)\b/.test(q))return null
 if(/^(mis cuentas|ver mis cuentas|que cuentas tengo|mis tarjetas|ver mis tarjetas)$/.test(q))return 'accounts'
 if(/\b(saldo bancario|saldo de mi|saldo en mi|cuanto dinero tengo|cuanto tengo en)\b/.test(q))return 'balance'
 if(/^(mis metas|ver mis metas|como van mis metas|cuanto tengo ahorrado en mis metas|mis metas de ahorro)$/.test(q))return 'goals'
 if(/^(mi presupuesto|ver mi presupuesto|como va mi presupuesto|cuanto me queda de mi presupuesto|cuanto me queda del presupuesto)( este mes| del mes pasado| mes pasado)?$/.test(q))return 'budget'
 const period='( este mes| del mes pasado| el mes pasado| mes pasado| de este mes)?$'
 const patterns=[['expenses','cuanto gaste|cuanto he gastado|cuanto gasto|mis gastos|total de gastos'],['income','cuanto gane|cuanto he ganado|cuanto ingrese|mis ingresos|total de ingresos'],['categories','en que gasto mas|en que gaste mas|gastos por categoria|cual fue mi mayor gasto'],['monthly','resumen financiero|resumen de mis finanzas|como van mis finanzas|como estan mis finanzas|mis movimientos|ver mis movimientos']]
 for(const [intent,pattern] of patterns)if(new RegExp('^(?:'+pattern+')'+period).test(q))return intent
 return null
}
// Resolve only explicit period follow-ups against the immediately preceding user turn.
export function resolveFinanceQuery(messages){
 const text=messages.at(-1)?.content||'';const direct=financeIntent(text)
 if(direct)return {intent:direct,text}
 const q=normalize(text)
 if(!/^(y )?(el mes pasado|mes pasado|este mes)$/.test(q))return null
 for(let i=messages.length-3;i>=0;i-=2){
  const previous=messages[i]?.content||'';const intent=financeIntent(previous)
  if(['monthly','expenses','income','categories','budget'].includes(intent))return {intent,text:q.includes('pasado')?'mes pasado':'este mes'}
  if(!/^(y )?(el mes pasado|mes pasado|este mes)$/.test(normalize(previous)))break
 }
 return null
}
export function capabilitiesAnswer(text){
 const q=normalize(text)
 if(!/^(y )?(que (es lo que )?puedes hacer( por mi)?|quien eres y que puedes hacer|como me puedes ayudar|en que me puedes ayudar)$/.test(q))return null
 return 'Soy PIPO, tu asistente financiero de Glacio. Puedo consultar tus ingresos, gastos, categorías, cuentas, tarjetas, presupuestos y metas registrados en la app. También puedo ayudarte a planificar tus ahorros y hacer cálculos con los datos que me compartas.\n\nTambién puedo preparar nuevos gastos, ingresos, cuentas, tarjetas, metas y presupuestos mensuales para que los revises y confirmes. También puedo preparar el archivo de cuentas y la actualización de presupuestos manuales con tu confirmación. No puedo hacer transferencias ni ver saldos bancarios en tiempo real.'
}
const cents=v=>{const n=Number(v);if(v==null||!Number.isFinite(n)||!Number.isSafeInteger(Math.round(n*100)))throw Error('Importe invalido');return Math.round(n*100)}
const sum=rows=>rows.reduce((s,r)=>{const n=s+cents(r.monto);if(!Number.isSafeInteger(n))throw Error('Importe excesivo');return n},0)
const money=n=>'S/ '+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const name=s=>String(s??'Sin nombre').replace(/[\r\n*`_<>\[\]]/g,' ').slice(0,90)
export function monthRange(text,now=new Date()){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const get=t=>Number(p.find(x=>x.type===t).value);const y=get('year'),m=get('month');const prev=normalize(text).includes('mes pasado');const d=new Date(Date.UTC(y,m-1-(prev?1:0),1));const start=d.toISOString().slice(0,10);d.setUTCMonth(d.getUTCMonth()+1);return {start,end:d.toISOString().slice(0,10),today:`${y}-${String(m).padStart(2,'0')}-${String(get('day')).padStart(2,'0')}`}
}
export async function financialAnswer({intent,text,userId,supabaseUrl,anonKey,authorization,fetchImpl,signal,now}){
 if(intent==='balance')return 'No puedo consultar el saldo real de tu banco. Glacio registra movimientos y cuentas, pero no está conectado al saldo bancario en tiempo real. Puedes preguntarme por tus ingresos, gastos o cuentas registradas.'
 const base=supabaseUrl.replace(/\/$/,'')+'/rest/v1/'
 async function rows(table,select,filters={}){
  const result=[];for(let offset=0;offset<10000;offset+=500){
   const query=new URLSearchParams({select,user_id:`eq.${userId}`,...filters,order:'id.asc',limit:'500',offset:String(offset)})
   // Config tables may use a composite key instead of id. Each query is scoped to a single month/user.
   if(table==='presupuestos_config'||table==='presupuestos_mensuales')query.delete('order')
   if(table==='presupuestos_categorias')query.set('order','categoria_id.asc')
   if(table==='movimientos'){query.append('fecha',`lte.${period.today}`);query.append('fecha',`lt.${period.end}`)}
   const r=await fetchImpl(base+table+'?'+query,{headers:{apikey:anonKey,Authorization:authorization,Accept:'application/json'},signal});if(!r.ok)throw Error('Lectura no disponible');const data=await r.json();if(!Array.isArray(data)||data.length>500)throw Error('Respuesta invalida');result.push(...data);if(data.length<500)return result
  }throw Error('Demasiados registros para una consulta completa')
 }
 const period=monthRange(text,now);const label=new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(period.start+'T00:00:00Z'))
 const note='\n\nDatos registrados en Glacio; no son saldos bancarios en tiempo real.'
 if(intent==='accounts'){
  const a=await rows('cuentas','nombre,entidad,moneda,activa,clase_tarjeta,tipo');const cards=normalize(text).includes('tarjetas');const active=a.filter(x=>x.activa!==false&&(!cards||['credito','debito'].includes(x.clase_tarjeta||x.tipo)));return active.length?(cards?'**Tus tarjetas activas en Glacio**':'**Tus cuentas activas en Glacio**')+'\n\n'+active.slice(0,30).map(x=>`- ${name(x.nombre)} · ${name(x.entidad||x.clase_tarjeta||x.tipo)} · ${name(x.moneda)}`).join('\n')+(active.length>30?`\n\nHay ${active.length} cuentas activas; se muestran las primeras 30.`:'')+note:(cards?'No tienes tarjetas activas registradas en Glacio.':'No tienes cuentas activas registradas en Glacio.')
 }
 if(intent==='goals'){
  const [a,b]=await Promise.all([rows('metas_ahorro','id,nombre,monto_objetivo,archivada'),rows('metas_progreso_v2','id,reservado')]);const active=a.filter(x=>!x.archivada);const map=new Map(b.map(x=>[x.id,x]));return active.length?'**Tus metas de ahorro**\n\n'+active.slice(0,30).map(x=>{const saved=cents(map.get(x.id)?.reservado??0),target=cents(x.monto_objetivo);return `- ${name(x.nombre)}: ${money(saved)} de ${money(target)}. Faltan ${money(Math.max(0,target-saved))}.`}).join('\n')+(active.length>30?'\n\nSe muestran las primeras 30 metas.':'')+'\n\nLas reservas son registros manuales, no dinero transferido.':'No tienes metas activas registradas.'
 }
 const moves=await rows('movimientos','id,tipo,monto,fecha,categoria_id',{fecha:`gte.${period.start}`});const expenses=moves.filter(m=>m.tipo==='egreso'),income=sum(moves.filter(m=>m.tipo==='ingreso')),spent=sum(expenses)
 if(intent==='budget'){
  const filters={periodo:`eq.${period.start}`};const [cfg,manual,limits,cats]=await Promise.all([rows('presupuestos_config','dinamico',filters),rows('presupuestos_mensuales','monto',filters),rows('presupuestos_categorias','categoria_id,monto',filters),rows('categorias','id,nombre,parent_id',{tipo:'eq.egreso'})]);const ids=new Set(limits.map(x=>String(x.categoria_id)));const map=new Map(cats.map(x=>[String(x.id),x]));const budget=cfg[0]?.dinamico?(limits.length?sum(limits.filter(x=>!ids.has(String(map.get(String(x.categoria_id))?.parent_id)))):null):manual.length?cents(manual[0].monto):null
  return budget===null?`No hay un presupuesto general guardado para ${label}. No he creado ni renovado ningún presupuesto.`:`**Presupuesto de ${label}**\n\n- Presupuesto: ${money(budget)}\n- Gastos registrados: ${money(spent)}\n- ${budget>=spent?'Disponible del presupuesto':'Exceso del presupuesto'}: ${money(Math.abs(budget-spent))}\n\nNo equivale al saldo de tu cuenta bancaria.`
 }
 if(intent==='expenses')return expenses.length?`En ${label} gastaste **${money(spent)}** en ${expenses.length} movimientos registrados.\n\n¿Quieres saber en qué categoría gastaste más?`:`No tienes gastos registrados en ${label}. El total registrado es **S/ 0.00**.`
 if(intent==='income')return moves.some(m=>m.tipo==='ingreso')?`En ${label} registraste **${money(income)}** de ingresos.`:`No tienes ingresos registrados en ${label}. El total registrado es **S/ 0.00**.`
 const cats=await rows('categorias','id,nombre',{tipo:'eq.egreso'});const map=new Map(cats.map(c=>[c.id,c.nombre]));const totals=new Map();for(const x of expenses)totals.set(x.categoria_id,(totals.get(x.categoria_id)||0)+cents(x.monto));const ranked=[...totals].sort((a,b)=>b[1]-a[1]).slice(0,5)
 const list=ranked.map(([id,n])=>`- ${name(map.get(id)||'Sin categoría')}: ${money(n)}${spent>0?` (${(n/spent*100).toFixed(1)} %)` : ''}`).join('\n')
 if(intent==='categories'){
  if(!ranked.length)return `Todavía no hay gastos registrados en ${label}, así que no puedo identificar una categoría principal.`
  const [id,n]=ranked[0];const top=name(map.get(id)||'Sin categoría');return `En ${label}, tu mayor categoría de gasto fue **${top}**, con **${money(n)}** de los ${money(spent)} registrados.${spent>0?` Representa el ${(n/spent*100).toFixed(1)} % del total.`:''}\n\n**Distribución de gastos registrados**\n\n${list}\n\n¿Quieres revisar ese gasto con más detalle?`
 }
 return `En ${label}, ${moves.length?'este es el resultado de tus movimientos registrados':'todavía no tienes movimientos registrados'}.\n\n- Ingresos: ${money(income)}\n- Gastos: ${money(spent)}\n- Resultado: **${money(income-spent)}**\n- Movimientos registrados: ${moves.length}`+(ranked.length?'\n\n**Principales categorías de gasto**\n\n'+list:'\n\nNo hay gastos registrados en este periodo.')+(income>0?`\n\nLa diferencia entre ingresos y gastos equivale al ${((income-spent)/income*100).toFixed(1)} % de tus ingresos registrados.`:'')+note
}
