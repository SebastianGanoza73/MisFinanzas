// Read-only semantic routing. The model can choose an allowed intent, never a table, ID, amount or write.
const normalize=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const allowed=new Set(['monthly','saving','expenses','income','categories','budget','budgetForecast','goals','goalNearest','goalDetail','goalPlan','categoryBudget','accounts','balance','remaining'])
const periods=new Set(['este mes','mes pasado','últimos 7 días','esta semana','sin especificar'])
export function unsupportedAction(text){return /^(?:pipo[, ]+)?(?:por favor[, ]+)?(?:crea|crear|registra|registrar|anota|agrega|anade|actualiza|modifica|cambia|elimina|borra|archiva|transfiere|paga|recuerdame|recuérdame|mejor ponle|ponle|quiero (?:crear|registrar|actualizar|eliminar|pagar|transferir))\b/i.test(normalize(text).trim())}
export function financialCandidate(text,previous){const q=normalize(text);return /\b(finanzas|financiero|financiera|presupuesto|ahorro|ahorrar|ahorrado|gasto[s]?|gaste|gastando|ingreso[s]?|dinero|sueldo|saldo|deuda[s]?|meta[s]?|cuenta[s]?|tarjeta[s]?|movimiento[s]?|soles|delivery|restaurante[s]?|iphone|netflix)\b/.test(q)||!!previous&&/^(?:y\b|que\b|como\b|cuanto\b|crees\b|me conviene\b|deberia\b|la de\b|el de\b|\d+ semanas)/.test(q.replace(/^[¿¡\s]+/,''))}
export function validateIntent(value,question,previous){
 if(!value||!allowed.has(value.intent)||!periods.has(value.period))return null
 if(unsupportedAction(question))return null
 let period=value.period==='sin especificar'?previous?.text||'este mes':value.period
 if(!['este mes','mes pasado','últimos 7 días','esta semana'].includes(period))period=/mes pasado/i.test(period)?'mes pasado':/7 d[ií]as/i.test(period)?'últimos 7 días':/esta semana/i.test(period)?'esta semana':'este mes'
 if(['budget','budgetForecast','categoryBudget'].includes(value.intent)&&['últimos 7 días','esta semana'].includes(period))return {intent:'budgetPeriodClarify',text:period}
 // Names and requested time horizons remain in the original user text, never fabricated by the model.
 if(['goalDetail','goalPlan','categoryBudget','accounts'].includes(value.intent))return {intent:value.intent,text:question+(value.intent==='categoryBudget'&&value.period!=='sin especificar'&&!/mes pasado|este mes/i.test(question)?' '+period:''),...(value.intent==='goalPlan'?{planText:question}:{})}
 return {intent:value.intent,text:period}
}
export async function classifyFinance({messages,previous,model,fetchImpl,signal}){
 const question=messages.at(-1).content
 if(!financialCandidate(question,previous)||unsupportedAction(question))return null
 const instruction='Clasifica SOLO la intención de consulta financiera REAL del último mensaje. Nunca autorices cambios, no calcules, no respondas al usuario. Si es una hipótesis, solicitud de escritura, pregunta sin datos suficientes o no encaja exactamente, devuelve intent "unknown". JSON estricto {"intent":"...","period":"..."}. Intenciones: monthly (resumen ingresos y gastos), saving (preocupación por ahorro o gastos), expenses, income, categories (distribución), budget (presupuesto general), budgetForecast (margen hasta fin de mes), categoryBudget (presupuesto de una categoría indicada), goals (progreso general), goalNearest (meta pendiente más avanzada), goalDetail (importe faltante de meta identificada), goalPlan (plan de ahorro), accounts, balance (saldo bancario), remaining (disponible ambiguo), unknown. period: este mes, mes pasado, últimos 7 días, esta semana, sin especificar. No inventes un periodo.'
 try{
  const response=await fetchImpl('http://127.0.0.1:11434/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),body:JSON.stringify({model,stream:false,format:'json',messages:[{role:'system',content:instruction},{role:'user',content:JSON.stringify({recentQuestions:messages.filter(m=>m.role==='user').slice(-3).map(m=>m.content),previousIntent:previous?.intent||null,question})}],options:{temperature:0,num_predict:100},keep_alive:'30m'})})
  if(!response.ok)return null;const data=await response.json();return validateIntent(JSON.parse(data.message?.content||'null'),question,previous)
 }catch{return null}
}
