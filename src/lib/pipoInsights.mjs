// Display-only parsing of the deterministic financial report format. Never executes actions.
const moneyPattern='S/ (-?[0-9,]+\\.\\d{2})'
const amount=s=>{const n=Number(s.replaceAll(',',''));return Number.isFinite(n)&&Number.isSafeInteger(Math.round(n*100))?n:null}
const field=(text,label)=>{const m=text.match(new RegExp('^- '+label+': (?:\\*\\*)?'+moneyPattern+'(?:\\*\\*)?$','m'));return m?amount(m[1]):null}
const money=n=>'S/ '+Number(n||0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2})

export function parseInsights(text){
 const budget=text.match(/^\*\*Presupuesto de ([^\n*]+)\*\*/)
 if(budget){
  const limit=field(text,'Presupuesto'),spent=field(text,'Gastos registrados')
  if(limit!==null&&spent!==null&&limit>=0&&spent>=0)return {kind:'budget',label:budget[1],limit,spent}
  return null
 }
 if(text.startsWith('**Tus metas de ahorro**')){
  const goals=[]
  for(const line of text.split('\n')){
   const m=line.match(/^- (.+): S\/ ([0-9,]+\.\d{2}) de S\/ ([0-9,]+\.\d{2})\. Faltan S\/ ([0-9,]+\.\d{2})\.$/)
   if(m){
    const [saved,target]=m.slice(2,4).map(amount)
    if(saved!==null&&target!==null&&saved>=0&&target>0)goals.push({name:m[1],saved,target})
   }
  }
  return goals.length?{kind:'goals',goals}:null
 }
 const monthly=text.match(/^En ([^,\n]+), (?:este es el resultado de tus movimientos registrados|todavía no tienes movimientos registrados)\./)
 const category=text.match(/^En ([^,\n]+), tu mayor categoría de gasto fue \*\*[^\n]+?\*\*, con \*\*S\/ [0-9,]+\.\d{2}\*\* de los S\/ ([0-9,]+\.\d{2}) registrados\./)
 const income=field(text,'Ingresos'),spent=field(text,'Gastos'),balance=field(text,'Resultado'),total=category?amount(category[2]):spent
 const categories=[]
 if((monthly||category)&&total>0)for(const line of text.split('\n')){
  const m=line.match(/^- (.+): S\/ ([0-9,]+\.\d{2}) \(\d+(?:\.\d+)? %\)$/)
  if(m){
   const value=amount(m[2])
   if(value!==null&&value>=0&&value<=total)categories.push({name:m[1],value})
  }
 }
 if(monthly&&income!==null&&spent!==null&&balance!==null&&income>=0&&spent>=0&&Math.round((income-spent)*100)===Math.round(balance*100))return {kind:'monthly',label:monthly[1],income,spent,balance,categories}
 if(category&&total>0&&categories.length)return {kind:'categories',label:category[1],spent:total,categories}
 const single=text.match(/^En ([^\n]+?) (gastaste|registraste) \*\*S\/ ([0-9,]+\.\d{2})\*\* (?:en \d+ movimientos registrados|de ingresos)\./)
 if(single){
  const value=amount(single[3])
  if(value!==null)return {kind:single[2]==='gastaste'?'expenses':'income',label:single[1],value}
 }
 const zero=text.match(/^No tienes (gastos|ingresos) registrados en ([^\n]+)\. El total registrado es \*\*S\/ 0\.00\*\*\.$/)
 if(zero)return {kind:zero[1]==='gastos'?'expenses':'income',label:zero[2],value:0}
 return null
}

export const progress=(value,total)=>total>0?Math.max(0,Math.min(100,value/total*100)):0

export function insightOpinion(input){
 const d=typeof input==='string'?parseInsights(input):input
 if(!d)return ''
 if(d.kind==='monthly'){
  const top=d.categories?.[0]
  if(d.balance<0)return `Este periodo vas ajustado: tus gastos superan tus ingresos por ${money(Math.abs(d.balance))}.${top?` Lo que más te pesa ahora es ${top.name}.`:''}`
  if(d.income===0&&d.spent===0)return 'Todavía no veo movimientos en ese periodo. Cuando registres algunos, te daré un análisis más útil.'
  if(d.balance===0)return `Vas en equilibrio: todo lo que ingresó este periodo prácticamente ya se usó.${top?` Tu mayor foco de gasto fue ${top.name}.`:''}`
  return `Tus ingresos registrados superan tus gastos por ${money(d.balance)}. Esto no demuestra ahorro real ni saldo bancario.${top?progress(top.value,d.spent)>=55?` Ojo con ${top.name}, porque concentra la mayor parte del gasto.`:` Tu categoría más fuerte por ahora es ${top.name}.`:''}`
 }
 if(d.kind==='categories'){
  const top=d.categories?.[0]
  if(!top)return 'Aún no hay gasto suficiente para detectar una categoría principal.'
  const share=progress(top.value,d.spent)
  if(share>=65)return `${top.name} se está llevando casi todo tu gasto (${share.toFixed(1)} %). Si quieres recortar, empezaría por ahí.`
  if(share>=45)return `${top.name} es tu categoría dominante por ahora. Aún puedes equilibrar mejor tus gastos si lo ves necesario.`
  return `Tus gastos están relativamente repartidos. ${top.name} lidera, pero no se está comiendo todo el presupuesto.`
 }
 if(d.kind==='budget'){
  const pct=d.limit>0?d.spent/d.limit*100:0
  const remaining=d.limit-d.spent
  if(remaining<0)return `Ya te pasaste del presupuesto por ${money(Math.abs(remaining))}. Conviene frenar un poco para no cerrar el mes aún más ajustado.`
  if(pct>=90)return `Vas muy justo: te quedan ${money(remaining)} y ya usaste ${pct.toFixed(1)} % del presupuesto.`
  if(pct>=70)return `Vas controlado, pero atento: aún tienes ${money(remaining)} disponibles.`
  return `Vas bien: todavía tienes ${money(remaining)} para moverte con margen.`
 }
 if(d.kind==='goals'){
  const completed=d.goals.filter(g=>g.saved>=g.target).length
  const near=d.goals.filter(g=>g.saved<g.target&&progress(g.saved,g.target)>=75).length
  const started=d.goals.filter(g=>g.saved>0&&g.saved<g.target).length
  const stalled=d.goals.filter(g=>g.saved<=0).length
  let message=''
  if(completed&&near){const best=d.goals.filter(g=>g.saved<g.target&&progress(g.saved,g.target)>=75).sort((a,b)=>progress(b.saved,b.target)-progress(a.saved,a.target))[0];message=`Vas por muy buen camino: ya completaste ${completed} ${completed===1?'meta':'metas'} y ${near===1?'tienes otra muy cerca':'tienes otras muy cerca'}. ${best.name} lleva ${progress(best.saved,best.target).toFixed(1)} %; faltan ${money(best.target-best.saved)}.`}
  else if(completed)message=`Buen trabajo: ya completaste ${completed} ${completed===1?'meta':'metas'}.`
  else if(near)message=`Vas avanzando bien: ${near===1?'hay una meta muy cerca de completarse':'hay metas muy cerca de completarse'}.`
  else if(started)message='Ya empezaste a mover tus metas, y eso suma bastante.'
  else message='Todavía no veo avance registrado en tus metas, pero estás a tiempo de retomarlas.'
  if(stalled>0)message+=` ${stalled===1?'Hay 1 meta sin ahorro registrado todavía.':`Hay ${stalled} metas sin ahorro registrado todavía.`}`
  return message
 }
 if(d.kind==='income')return d.value>0?`Llevas ${money(d.value)} de ingresos registrados en ese periodo.`:'Todavía no tienes ingresos registrados en ese periodo.'
 if(d.kind==='expenses')return d.value>0?`Llevas ${money(d.value)} de gastos registrados en ese periodo.`:'Todavía no tienes gastos registrados en ese periodo.'
 return ''
}
