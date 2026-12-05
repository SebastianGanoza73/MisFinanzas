const supported = (source,type) => (source==='Yape'&&type==='ingreso') || (source==='BCP'&&type==='egreso') || (source==='Plin'&&['ingreso','egreso'].includes(type))
const key = (owner,source,type) => source==='Yape'&&type==='ingreso' ? `mf:pipo:yape:${owner}` : `mf:pipo:rule:${owner}:${source}:${type}`
export function readPipoRules(owner,source='Yape',type='ingreso') {
 if(!owner||!supported(source,type))return {}
 try {const r=JSON.parse(localStorage.getItem(key(owner,source,type))); return r&&typeof r==='object'&&!Array.isArray(r)?r:{}} catch{return {}}
}
export function savePipoRules(owner,rule,source='Yape',type='ingreso') {
 if(!owner||!supported(source,type))throw Error('Regla inválida')
 localStorage.setItem(key(owner,source,type),JSON.stringify({category:rule.category||'',account:rule.account||'',quick:source==='Yape'&&type==='ingreso'&&rule.quick===true,handsFree:source==='Yape'&&type==='ingreso'&&rule.handsFree===true,since:source==='Yape'&&type==='ingreso'&&rule.handsFree===true?Date.now():0}))
}
export const validCategories = (cats,type) => cats.filter(c=>c.activa&&c.tipo===type&&(!c.parent_id||cats.some(p=>p.id===c.parent_id&&p.activa&&p.tipo===type)))
export const validIncomeCategories = cats => validCategories(cats,'ingreso')
export const validPenAccounts = accounts => accounts.filter(c=>c.activa&&c.moneda==='PEN')
export const validPipoRule = (rule,cats,accounts,type='ingreso') => !!(validCategories(cats,type).some(c=>c.id===rule.category)&&validPenAccounts(accounts).some(c=>c.id===rule.account))
