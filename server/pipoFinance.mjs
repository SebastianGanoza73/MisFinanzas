// Local read-only financial tools. All requests use the verified user's JWT and RLS.
const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[¿?¡!.,]/g,'').trim().replace(/\s+/g,' ')
export function financeIntent(text){
 const q=normalize(text).replace(/^[-–—]\s*/, '').replace(/^pipo\s+/, '').replace(/\s+pipo$/, '').replace(/^(?:por favor |dime |me puedes decir |podrias decirme |quisiera saber )/, '')
 if(/\b(registra|crea|agrega|borra|elimina|modifica|transfiere|paga|actualiza|quiero crear|quiero registrar)\b/.test(q))return null
 if(/\b(si gano|si gasto|gano|ganara|supongamos|hipotetico)\b/.test(q))return null
 if(/\b(preocupad[oa] por mis finanzas|no logro ahorrar|no consigo ahorrar|no puedo ahorrar|no logre ahorrar|no ahorro nada|no me alcanza|no estoy ahorrando)\b/.test(q)&&! /\b(si|supongamos|ejemplo)\b/.test(q))return 'saving'
 if(/\b(llegare|llegar|alcanza|alcanzara|aguantare)\b.*\b(fin de mes|final del mes)\b/.test(q))return 'budgetForecast'
 if(/^(?:como va|cuanto me queda de|cuanto queda de|cual es|ver) mi presupuesto (?:de|para) .+$/.test(q)&&! /presupuesto (?:de|para) (?:este mes|el mes pasado|mes pasado)$/.test(q))return 'categoryBudget'
 if(/\b(meta[s]?)\b.*\b(mas cerca|proxima|casi complet|falta menos)\b/.test(q))return 'goalNearest'
 if(/^(?:cuanto me falta para (?:comprar|alcanzar|completar)|cuanto falta para) .+$/.test(q))return 'goalDetail'
 if(/\b(cuanto (?:deberia|tendria que|necesito) ahorrar|cuanto ahorrar)\b/.test(q))return 'goalPlan'
 if(/\b(gastando demasiado|en que gastos podria ahorrar|en que puedo ahorrar|que gastos puedo reducir)\b/.test(q))return 'saving'
 if(/^(mis cuentas|ver mis cuentas|que cuentas tengo|mis tarjetas|ver mis tarjetas)$/.test(q))return 'accounts'
 if(/\b(saldo bancario|saldo de mi|saldo en mi|cuanto dinero tengo|cuanto tengo en)\b/.test(q))return 'balance'
 if(/^(mis metas|ver mis metas|como (?:van|estan|marchan) mis metas(?: de ahorro)?|cuanto tengo ahorrado en mis metas|mis metas de ahorro|como va mi ahorro en metas|progreso de mis metas)$/.test(q))return 'goals'
 if(/^(mi presupuesto|ver mi presupuesto|como va mi presupuesto|cuanto me queda de mi presupuesto|cuanto me queda del presupuesto)( este mes| de este mes| del mes pasado| mes pasado)?$/.test(q))return 'budget'
 // Only actual-finance statements, not hypothetical amounts or commands.
 if(!/\b(?:si (?:no|gano|gastara|ahorrara|tuviera)|supongamos|hipotetico|ejemplo|quisiera|deberia)\b/.test(q)&&/(?:^|\b(?:siento que|creo que|me preocupa que|la verdad es que|ya) )(?:no ahorro(?: nada)?|no estoy ahorrando(?: nada)?|no consigo ahorrar|no logro ahorrar|no puedo ahorrar|no me alcanza(?: el dinero)?|no (?:me )?alcanza ni para (?:el )?agua|gasto demasiado|estoy gastando demasiado)(?: este mes)?$/.test(q))return 'saving'
 if(/^(?:ayudame a (?:revisar|entender|organizar) mis finanzas|revisa mis finanzas|analiza mis gastos|revisa mis gastos)(?: este mes| el mes pasado| del mes pasado| de los ultimos 7 dias| esta semana)?$/.test(q))return 'monthly'
 const period='( este mes| del mes pasado| el mes pasado| mes pasado| de este mes| en los ultimos 7 dias| de los ultimos 7 dias| durante los ultimos 7 dias| durante ultimos 7 dias| los ultimos 7 dias| durante esta semana| esta semana)?$'
 const patterns=[['expenses','cuanto (?:dinero )?gaste|cuanto (?:dinero )?he gastado|cuanto gasto|mis gastos|total de gastos|cuanto llevo gastado|cuanto dinero ha salido'],['income','cuanto gane|cuanto he ganado|cuanto ingrese|cuanto (?:dinero )?(?:recibi|he recibido)|mis ingresos|total de ingresos|cuanto dinero entro|cuanto llevo de ingresos'],['categories','en que gasto mas|en que gaste mas|gastos por categoria|cual fue mi mayor gasto'],['monthly','resumen financiero|resumen de mis finanzas|como van mis finanzas|como estan mis finanzas|mis movimientos|ver mis movimientos']]
 for(const [intent,pattern] of patterns)if(new RegExp('^(?:'+pattern+')'+period).test(q))return intent
 return null
}
// Follow-ups inherit only the nearest supported financial conversation, not an arbitrary old topic.
const financialPeriod=text=>/mes pasado/.test(normalize(text))?'mes pasado':/ultimos 7 dias/.test(normalize(text))?'últimos 7 días':/esta semana/.test(normalize(text))?'esta semana':'este mes'
const periodFollow=q=>/^(?:y )?(?:durante |en |de )?(?:el mes pasado|mes pasado|este mes|los ultimos 7 dias|ultimos 7 dias|esta semana)$/.test(q)
const followIntent=q=>/^(?:y )?(?:en que gaste mas|en que gasto mas|cual fue mi mayor gasto|en que se me va el dinero)$/.test(q)?'categories':/^(?:y )?(?:cuanto gaste|cuanto he gastado|mis gastos)$/.test(q)?'expenses':/^(?:y )?(?:cuanto gane|mis ingresos|cuanto ingrese|cuanto recibi|cuanto dinero recibi|los ingresos)$/.test(q)?'income':/^(?:y )?cuanto me queda(?: disponible)?$/.test(q)?'remaining':null
export function resolveFinanceQuery(messages){
 let previous=null, goalText='', goalChoice=''
 for(const m of messages){
  if(m.role!=='user')continue
  const text=m.content||'',q=normalize(text).replace(/^pipo\s+/,''),direct=financeIntent(text),follow=followIntent(q)
  if(direct==='goalDetail'){goalText=text;goalChoice=''}
  if(!direct&&!previous) {goalText='';goalChoice=''}
  const choice=q.match(/^(?:la |el )?(?:de|con) (?:s\/ ?)?([0-9]+(?:[.,][0-9]{3})*)(?: soles)?$/)
  if(choice&&previous&&['goalDetail','goalPlan'].includes(previous.intent)){goalChoice=choice[1].replace(/[.,]/g,'');previous={...previous,text:goalText||previous.text,goalChoice};continue}
  if(direct==='goalPlan'||(previous?.intent==='goalPlan'&&/^\d{1,3} semanas?$/.test(q))){previous={intent:'goalPlan',text:goalText||previous?.text||text,goalChoice,planText:text};continue}
  if(/^(?:que me recomendarias hacer|que me recomiendas(?: hacer)?|que puedo hacer para mejorar|que harias tu en mi situacion|que opinas de mi progreso|crees que voy por buen camino)$/.test(q)&&previous){if(['goals','goalNearest','goalDetail','goalPlan'].includes(previous.intent)){previous={intent:'goals',text};continue}if(['budget','budgetForecast','categoryBudget'].includes(previous.intent)){previous={intent:'budgetForecast',text:financialPeriod(previous.text)};continue}if(['saving','monthly','categories','expenses','income'].includes(previous.intent)){previous={intent:'saving',text:financialPeriod(previous.text),conversation:'recommend'};continue}}
  const periodCapable=previous&&['monthly','saving','expenses','income','categories','budget'].includes(previous.intent)
  if(periodFollow(q)&&periodCapable)previous=previous.intent==='budget'&&/semana|7 dias/.test(q)?{intent:'budgetPeriodClarify',text:q}:{intent:previous.intent,text:financialPeriod(q)}
  else if(follow&&periodCapable&&follow!=='remaining')previous={intent:follow,text:financialPeriod(previous.text)}
  else if(follow==='remaining')previous=previous?.intent==='categoryBudget'?previous:{intent:['budget','budgetForecast'].includes(previous?.intent)?'budget':'remaining',text:['budget','budgetForecast'].includes(previous?.intent)?financialPeriod(previous.text):text}
  else {const continued=direct==='saving'&&previous?.intent==='saving';previous=direct?{intent:direct,text,...(continued?{conversation:'followup'}:{})}:null;if(!['goalDetail','goalPlan','goalNearest','goals'].includes(direct)){goalText='';goalChoice=''}}
 }
 return previous
}
export function capabilitiesAnswer(text){
 const q=normalize(text)
 if(!/^(y )?(que (es lo que )?puedes hacer( por mi)?|quien eres y que puedes hacer|como me puedes ayudar|en que me puedes ayudar)$/.test(q))return null
 return 'Soy PIPO, tu asistente financiero de Glacio. Puedo consultar tus ingresos, gastos, categorías, cuentas, tarjetas, presupuestos y metas registrados en la app. También puedo ayudarte a planificar tus ahorros y hacer cálculos con los datos que me compartas.\n\nTambién puedo preparar nuevos gastos, ingresos, cuentas, tarjetas, metas y presupuestos mensuales para que los revises y confirmes. También puedo preparar el archivo de cuentas y la actualización de presupuestos manuales con tu confirmación. No puedo hacer transferencias ni ver saldos bancarios en tiempo real.'
}
// Convert decimal amounts to integer cents without silent rounding.
const cents=value=>{
 if(typeof value!=='number'&&typeof value!=='string'){
  throw Error('Importe invalido')
 }

 if(typeof value==='number'&&!Number.isFinite(value)){
  throw Error('Importe invalido')
 }

 const text=String(value)

 if(!/^\d{1,16}(?:\.\d{1,2})?$/.test(text)){
  throw Error('Importe invalido')
 }

 const [whole,fraction='']=text.split('.')

 const amount=
  BigInt(whole)*100n+
  BigInt(fraction.padEnd(2,'0'))

 if(amount>BigInt(Number.MAX_SAFE_INTEGER)){
  throw Error('Importe excesivo')
 }

 return Number(amount)
}
const sum=rows=>rows.reduce((s,r)=>{const n=s+cents(r.monto);if(!Number.isSafeInteger(n))throw Error('Importe excesivo');return n},0)
const money=n=>{
 if(!Number.isSafeInteger(n)){
  throw Error('Importe excesivo')
 }

 const absolute=BigInt(Math.abs(n))
 const whole=absolute/100n
 const fraction=String(absolute%100n).padStart(2,'0')

 return 'S/ '+(n<0?'-':'')
  +whole.toLocaleString('en-US')
  +'.'+fraction
}
const name=s=>String(s??'Sin nombre').replace(/[\r\n*`_<>\[\]]/g,' ').slice(0,90)
export function monthRange(text,now=new Date()){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const get=t=>Number(p.find(x=>x.type===t).value);const y=get('year'),m=get('month');const prev=normalize(text).includes('mes pasado');const d=new Date(Date.UTC(y,m-1-(prev?1:0),1));const start=d.toISOString().slice(0,10);d.setUTCMonth(d.getUTCMonth()+1);return {start,end:d.toISOString().slice(0,10),today:`${y}-${String(m).padStart(2,'0')}-${String(get('day')).padStart(2,'0')}`}
}
export async function financialAnswer({intent,text,goalChoice,planText,conversation,userId,supabaseUrl,anonKey,authorization,fetchImpl,signal,now}){
 if(intent==='budgetPeriodClarify')return 'Los presupuestos de Glacio son mensuales. ¿Quieres consultar el presupuesto de este mes o los gastos registrados de la semana?'
 if(intent==='remaining')return '¿Te refieres a lo que queda de tu presupuesto, al resultado de ingresos menos gastos registrados o al saldo de una cuenta? Puedo consultar los dos primeros; no puedo ver el saldo bancario real.'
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
 const period=monthRange(text,now);let label=new Intl.DateTimeFormat('es-PE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(period.start+'T00:00:00Z'))
 if(!['budget','budgetForecast','categoryBudget'].includes(intent)&&financialPeriod(text)==='últimos 7 días'){
  const start=new Date(period.today+'T12:00:00Z');start.setUTCDate(start.getUTCDate()-6);period.start=start.toISOString().slice(0,10);label='los últimos 7 días'
 }else if(!['budget','budgetForecast','categoryBudget'].includes(intent)&&financialPeriod(text)==='esta semana'){
  const start=new Date(period.today+'T12:00:00Z');start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7));period.start=start.toISOString().slice(0,10);label='esta semana'
 }
 const note='\n\nDatos registrados en Glacio; no son saldos bancarios en tiempo real.'
 if(intent==='accounts'){
  const a=await rows('cuentas','nombre,entidad,moneda,activa,clase_tarjeta,tipo');const cards=normalize(text).includes('tarjetas');const active=a.filter(x=>x.activa!==false&&(!cards||['credito','debito'].includes(x.clase_tarjeta||x.tipo)));return active.length?(cards?'**Tus tarjetas activas en Glacio**':'**Tus cuentas activas en Glacio**')+'\n\n'+active.slice(0,30).map(x=>`- ${name(x.nombre)} · ${name(x.entidad||x.clase_tarjeta||x.tipo)} · ${name(x.moneda)}`).join('\n')+(active.length>30?`\n\nHay ${active.length} cuentas activas; se muestran las primeras 30.`:'')+note:(cards?'No tienes tarjetas activas registradas en Glacio.':'No tienes cuentas activas registradas en Glacio.')
 }
 if(['goals','goalNearest','goalDetail','goalPlan'].includes(intent)){
  const [a,b]=await Promise.all([rows('metas_ahorro','id,nombre,monto_objetivo,archivada,fecha_objetivo'),rows('metas_progreso_v2','id,reservado')]);const map=new Map(b.map(x=>[String(x.id),x]));const goals=a.filter(x=>!x.archivada).map(x=>({name:name(x.nombre),saved:cents(map.get(String(x.id))?.reservado??0),target:cents(x.monto_objetivo),deadline:x.fecha_objetivo})).filter(g=>g.target>0).map(g=>({...g,remaining:Math.max(0,g.target-g.saved)}));
  if(!goals.length)return 'No tienes metas activas registradas.'
  const line=g=>`- ${g.name}: ${money(g.saved)} de ${money(g.target)}. Faltan ${money(g.remaining)}.`
  if(intent==='goals')return '**Tus metas de ahorro**\n\n'+goals.slice(0,30).map(line).join('\n')+(goals.length>30?'\n\nSe muestran las primeras 30 metas.':'')+'\n\nLas reservas son registros manuales, no dinero transferido.'
  if(intent==='goalNearest'){const incomplete=goals.filter(g=>g.remaining>0).sort((a,b)=>a.remaining/a.target-b.remaining/b.target);if(!incomplete.length)return '¡Todas tus metas activas están completas!';const g=incomplete[0];return `La meta pendiente con mayor avance es **${g.name}**: ${(g.saved/g.target*100).toFixed(1)} %. Te faltan ${money(g.remaining)}. Las metas ya completadas no cuentan en esta comparación.`}
  const q=normalize(text);let matches=goals.filter(g=>(' '+q+' ').includes(' '+normalize(g.name)+' '));if(goalChoice)matches=matches.filter(g=>g.saved===Number(goalChoice)*100);if(!matches.length&&!goalChoice&&intent==='goalPlan'&&goals.length===1)matches=goals;
  if(matches.length!==1)return (matches.length>1?'Encontré varias metas con ese nombre. ¿Cuál quieres revisar?':'¿Qué meta quieres revisar?')+'\n\n'+(matches.length?matches:goals).slice(0,30).map(line).join('\n');
  const g=matches[0];if(intent==='goalDetail')return `Para **${g.name}** te faltan ${money(g.remaining)}. Llevas ${money(g.saved)} de ${money(g.target)} (${(g.saved/g.target*100).toFixed(1)} %).`;
  if(!g.remaining)return `¡Ya completaste ${g.name}! No necesitas reservar más para esa meta.`;
  const weeksMatch=normalize(planText||'').match(/\b(\d{1,3}) semanas?\b/);let weeks=weeksMatch?Number(weeksMatch[1]):null;if(weeks!==null&&weeks<1)return 'Indícame un plazo de al menos una semana.';if(!weeks&&g.deadline&&/^\d{4}-\d{2}-\d{2}$/.test(g.deadline)){const days=Math.ceil((Date.parse(g.deadline)-Date.parse(period.today))/86400000);if(days>0){const daily=Math.ceil(g.remaining/days);return `Te faltan ${money(g.remaining)} para ${g.name}. Hasta tu fecha límite (${g.deadline}) quedan ${days} días; reserva aproximadamente ${money(daily)} al día, o el equivalente de ${money(Math.ceil(g.remaining*7/days))} por semana. Si faltan menos de 7 días, reserva el importe pendiente antes de la fecha.`}}
  if(!weeks)return `Te faltan ${money(g.remaining)} para ${g.name}. Como no hay un plazo futuro definido, en 10 semanas serían ${money(Math.ceil(g.remaining/10))} por semana; en 52 semanas, ${money(Math.ceil(g.remaining/52))}. ¿En cuántas semanas quieres lograrlo?`;
  return `Para completar ${g.name} en ${weeks} semanas, reserva aproximadamente ${money(Math.ceil(g.remaining/weeks))} por semana. Es una estimación sobre tus ahorros registrados, no una transferencia.`
 }
 const moves=await rows(
  'movimientos',
  'id,tipo,monto,fecha,categoria_id',
  {fecha:`gte.${period.start}`}
 )

 // Never silently ignore invalid financial records.
 for(const movement of moves){
  if(!movement||
   !['ingreso','egreso'].includes(movement.tipo)||
   cents(movement.monto)<=0
  ){
   throw Error('Movimiento invalido')
  }
 }

 const expenses=moves.filter(m=>m.tipo==='egreso')
 const income=sum(moves.filter(m=>m.tipo==='ingreso'))
 const spent=sum(expenses)
 if(['budget','budgetForecast','categoryBudget'].includes(intent)){
  const filters={periodo:`eq.${period.start}`};const [cfg,manual,limits,cats]=await Promise.all([rows('presupuestos_config','dinamico',filters),rows('presupuestos_mensuales','monto',filters),rows('presupuestos_categorias','categoria_id,monto',filters),rows('categorias','id,nombre,parent_id',{tipo:'eq.egreso'})]);const ids=new Set(limits.map(x=>String(x.categoria_id)));const map=new Map(cats.map(x=>[String(x.id),x]));const budget=cfg[0]?.dinamico?(limits.length?sum(limits.filter(x=>!ids.has(String(map.get(String(x.categoria_id))?.parent_id)))):null):manual.length?cents(manual[0].monto):null
  if(intent==='categoryBudget'){
   const q=normalize(text);const wanted=q.match(/presupuesto (?:de|para) (.+?)(?: este mes| del mes pasado| el mes pasado)?$/)?.[1];const found=cats.filter(c=>normalize(c.nombre)===wanted);if(found.length!==1)return 'No encontré una categoría inequívoca con ese nombre. Indícame el nombre tal como aparece en Glacio.';const cat=found[0],limit=limits.find(x=>String(x.categoria_id)===String(cat.id));if(!limit)return `No hay un presupuesto guardado para ${name(cat.nombre)} en ${label}.`;const children=new Set([String(cat.id)]);for(let i=0;i<cats.length;i++){let changed=false;for(const c of cats)if(children.has(String(c.parent_id))&&!children.has(String(c.id))){children.add(String(c.id));changed=true}if(!changed)break}const used=sum(expenses.filter(x=>children.has(String(x.categoria_id)))),cap=cents(limit.monto);return `**Presupuesto de ${name(cat.nombre)} · ${label}**\n\n- Presupuesto: ${money(cap)}\n- Gastos registrados: ${money(used)}\n- ${cap>=used?'Disponible del presupuesto':'Exceso del presupuesto'}: ${money(Math.abs(cap-used))}\n\nNo equivale al saldo de tu cuenta bancaria.`+(budget===null?'\n\nNo hay un límite general registrado para comparar.':`\n\nMargen general del mes: ${money(Math.max(0,budget-spent))}. ${budget-spent<cap-used?`Aunque quede margen en esta categoría, el límite general restringe el gasto adicional a ${money(Math.max(0,budget-spent))}.`: 'El límite de esta categoría también debe respetarse.'}${spent>budget?' El presupuesto general ya está excedido por '+money(spent-budget)+'.':''}`)
  }
  if(intent==='budgetForecast'){
   if(budget===null)return `No hay un presupuesto general guardado para ${label}.`;if(period.today>=period.end)return `El periodo ya terminó: registraste ${money(spent)} de ${money(budget)} presupuestados.`;const days=Math.ceil((Date.parse(period.end)-Date.parse(period.today))/86400000),remaining=budget-spent;if(remaining<=0)return `Ya utilizaste todo el presupuesto${remaining<0?', con un exceso de '+money(-remaining):''}. Quedan ${days} días incluyendo hoy. Prioriza los gastos indispensables y revisa tu límite; no puedo garantizar cómo cerrarás el mes.`;return `Te quedan ${money(remaining)} para ${days} días, incluido hoy: aproximadamente **${money(Math.floor(remaining/days))} diarios**. Has utilizado ${budget>0?(spent/budget*100).toFixed(1):'0'} % del límite. ${spent/budget>=.9?'El margen es muy reducido.':'Revisa si alcanza para tus gastos pendientes.'} No puedo garantizar que llegarás a fin de mes sin conocer tus gastos futuros. El presupuesto disponible no es tu saldo bancario.`
  }
  return budget===null?`No hay un presupuesto general guardado para ${label}. No he creado ni renovado ningún presupuesto.`:`**Presupuesto de ${label}**\n\n- Presupuesto: ${money(budget)}\n- Gastos registrados: ${money(spent)}\n- ${budget>=spent?'Disponible del presupuesto':'Exceso del presupuesto'}: ${money(Math.abs(budget-spent))}\n\nNo equivale al saldo de tu cuenta bancaria.`
 }
 if(intent==='expenses')return expenses.length?`En ${label} gastaste **${money(spent)}** en ${expenses.length} movimientos registrados.\n\n¿Quieres saber en qué categoría gastaste más?`:`No tienes gastos registrados en ${label}. El total registrado es **S/ 0.00**.`
 if(intent==='income')return moves.some(m=>m.tipo==='ingreso')?`En ${label} registraste **${money(income)}** de ingresos.`:`No tienes ingresos registrados en ${label}. El total registrado es **S/ 0.00**.`
 const cats=await rows('categorias','id,nombre',{tipo:'eq.egreso'});const map=new Map(cats.map(c=>[c.id,c.nombre]));const totals=new Map();for(const x of expenses)totals.set(x.categoria_id,(totals.get(x.categoria_id)||0)+cents(x.monto));const ranked=[...totals].sort((a,b)=>b[1]-a[1]).slice(0,5)
 const remainder=spent-ranked.reduce((a,[,n])=>a+n,0)
 const list=[...ranked.map(([id,n])=>[name(map.get(id)||'Sin categoría'),n]),...(remainder>0?[['Otras categorías',remainder]]:[])].map(([label,n])=>`- ${label}: ${money(n)}${spent>0?` (${(n/spent*100).toFixed(1)} %)` : ''}`).join('\n')
 const savingsExample=ranked.length&&ranked[0][1]>0?`\n\nSi una reducción del 10 % en ${name(map.get(ranked[0][0])||'tu categoría principal')} fuera viable, equivaldría a ${money(Math.round(ranked[0][1]/10))} sobre los gastos de ese periodo. Es un escenario, no un ahorro garantizado; prioriza tus necesidades básicas.`:''
 if(intent==='saving'&&conversation){
  if(!moves.length)return 'Todavía no hay registros suficientes en ese periodo. Si faltan ingresos o gastos, podemos empezar por registrarlos.'
  const top=ranked[0],topName=top?name(map.get(top[0])||'tu categoría principal'):null
  if(conversation==='followup'){
   const [a,b]=await Promise.all([rows('metas_ahorro','id,nombre,monto_objetivo,archivada'),rows('metas_progreso_v2','id,reservado')]);const saved=new Map(b.map(x=>[String(x.id),cents(x.reservado??0)]));const goals=a.filter(x=>!x.archivada&&cents(x.monto_objetivo)>0).map(x=>({name:name(x.nombre),target:cents(x.monto_objetivo),saved:saved.get(String(x.id))??0}));const completed=goals.filter(g=>g.saved>=g.target).length,nearest=goals.filter(g=>g.saved<g.target&&g.saved>0).sort((a,b)=>b.saved/b.target-a.saved/a.target)[0]
   return 'Entiendo lo frustrante que puede ser trabajar y sentir que no avanzas. '+(completed?`Ya tienes ${completed} ${completed===1?'meta completada':'metas completadas'}. `:'')+(nearest?`En ${nearest.name} llevas ${(nearest.saved/nearest.target*100).toFixed(1)} % y faltan ${money(nearest.target-nearest.saved)}. `:'')+(income<spent?'Ahora conviene revisar los gastos pendientes antes de comprometer más dinero.':'El resultado de tus movimientos no demuestra que el dinero esté disponible para ahorrar. Revisemos primero tus compromisos.')
  }
  return 'Empezaría por revisar tus gastos esenciales y los pagos que aún tienes pendientes.'+(top?`\n\n- Revisa si ${topName} (${money(top[1])}) fue un gasto puntual o habitual. Si fuera viable reducirlo un 10 %, serían ${money(Math.round(top[1]/10))} en un periodo comparable, no un ahorro garantizado.`:'')+'\n- Comprueba si todos tus ingresos están registrados.\n- Reserva dinero para una meta solo después de cubrir lo necesario. No hace falta cambiar todos tus hábitos de golpe.'
 }
 if(intent==='categories'){
  if(!ranked.length)return `Todavía no hay gastos registrados en ${label}, así que no puedo identificar una categoría principal.`
  const [id,n]=ranked[0];const top=name(map.get(id)||'Sin categoría');return `En ${label}, tu mayor categoría de gasto fue **${top}**, con **${money(n)}** de los ${money(spent)} registrados.${spent>0?` Representa el ${(n/spent*100).toFixed(1)} % del total.`:''}\n\n**Distribución de gastos registrados**\n\n${list}\n\n¿Quieres revisar ese gasto con más detalle?`
 }
 return `En ${label}, ${moves.length?'este es el resultado de tus movimientos registrados':'todavía no tienes movimientos registrados'}.\n\n- Ingresos: ${money(income)}\n- Gastos: ${money(spent)}\n- Resultado: **${money(income-spent)}**\n- Movimientos registrados: ${moves.length}`+(ranked.length?'\n\n**Principales categorías de gasto**\n\n'+list:'\n\nNo hay gastos registrados en este periodo.')+(income>0?`\n\nLa diferencia entre ingresos y gastos equivale al ${((income-spent)/income*100).toFixed(1)} % de tus ingresos registrados.`:'')+note+(intent==='saving'?(!moves.length?'\n\nEntiendo tu preocupación. Todavía no hay registros suficientes para saber qué está pasando; registra tus ingresos y gastos antes de sacar conclusiones.':income<=0?'\n\nEntiendo tu preocupación. Faltan ingresos registrados para calcular cuánto podrías reservar. Si falta algún ingreso, añádelo antes de ajustar tus gastos.':income-spent>0?'\n\nEntiendo tu preocupación. La diferencia es positiva, pero no demuestra que hayas ahorrado ese dinero. Revisa tus compromisos pendientes y, si queda dinero disponible, reserva una parte en una meta.':'\n\nEntiendo tu preocupación. Tus gastos registrados igualan o superan tus ingresos del periodo. Revisemos primero las categorías principales, sin recortar necesidades básicas ni asumir que todos los gastos son evitables.'):'')+(intent==='saving'?savingsExample:'')
}
