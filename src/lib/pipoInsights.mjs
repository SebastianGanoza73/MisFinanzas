// Display-only parsing of the deterministic financial report format. Never executes actions.
const moneyPattern='S/ (-?[0-9,]+\\.\\d{2})'
const amount=s=>{const n=Number(s.replaceAll(',',''));return Number.isFinite(n)&&Number.isSafeInteger(Math.round(n*100))?n:null}
const field=(text,label)=>{const m=text.match(new RegExp('^- '+label+': (?:\\*\\*)?'+moneyPattern+'(?:\\*\\*)?$','m'));return m?amount(m[1]):null}
export function parseInsights(text){
 const budget=text.match(/^\*\*Presupuesto de ([^\n*]+)\*\*/)
 if(budget){const limit=field(text,'Presupuesto'),spent=field(text,'Gastos registrados');if(limit!==null&&spent!==null&&limit>=0&&spent>=0)return {kind:'budget',label:budget[1],limit,spent};return null}
 if(text.startsWith('**Tus metas de ahorro**')){const goals=[];for(const line of text.split('\n')){const m=line.match(/^- (.+): S\/ ([0-9,]+\.\d{2}) de S\/ ([0-9,]+\.\d{2})\. Faltan S\/ ([0-9,]+\.\d{2})\.$/);if(m){const [saved,target]=m.slice(2,4).map(amount);if(saved!==null&&target!==null&&saved>=0&&target>0)goals.push({name:m[1],saved,target})}}return goals.length?{kind:'goals',goals}:null}
 const monthly=text.match(/^En ([^,\n]+), (?:este es el resultado de tus movimientos registrados|todavía no tienes movimientos registrados)\./)
 const category=text.match(/^En ([^,\n]+), tu mayor categoría de gasto fue \*\*[^\n]+?\*\*, con \*\*S\/ [0-9,]+\.\d{2}\*\* de los S\/ ([0-9,]+\.\d{2}) registrados\./)
 const income=field(text,'Ingresos'),spent=field(text,'Gastos'),balance=field(text,'Resultado');const total=category?amount(category[2]):spent
 const categories=[];if((monthly||category)&&total>0)for(const line of text.split('\n')){const m=line.match(/^- (.+): S\/ ([0-9,]+\.\d{2}) \(\d+(?:\.\d+)? %\)$/);if(m){const value=amount(m[2]);if(value!==null&&value>=0&&value<=total)categories.push({name:m[1],value})}}
 if(monthly&&income!==null&&spent!==null&&balance!==null&&income>=0&&spent>=0&&Math.round((income-spent)*100)===Math.round(balance*100))return {kind:'monthly',label:monthly[1],income,spent,balance,categories}
 if(category&&total>0&&categories.length)return {kind:'categories',label:category[1],spent:total,categories}
 const single=text.match(/^En ([^\n]+?) (gastaste|registraste) \*\*S\/ ([0-9,]+\.\d{2})\*\* (?:en \d+ movimientos registrados|de ingresos)\./)
 if(single){const value=amount(single[3]);if(value!==null)return {kind:single[2]==='gastaste'?'expenses':'income',label:single[1],value}}
 const zero=text.match(/^No tienes (gastos|ingresos) registrados en ([^\n]+)\. El total registrado es \*\*S\/ 0\.00\*\*\.$/)
 if(zero)return {kind:zero[1]==='gastos'?'expenses':'income',label:zero[2],value:0}
 return null
}
export const progress=(value,total)=>total>0?Math.max(0,Math.min(100,value/total*100)):0
