// Device-local preferences, scoped to the authenticated user. Never store tokens.
export const readPipoRules = owner => {
  if (!owner) return {}
  try { return JSON.parse(localStorage.getItem(`mf:pipo:yape:${owner}`)) || {} } catch { return {} }
}
export const savePipoRules = (owner, rule) => {
  if (!owner) throw Error('No session')
  localStorage.setItem(`mf:pipo:yape:${owner}`, JSON.stringify({ category: rule.category, account: rule.account, quick: rule.quick === true }))
}
export const validIncomeCategories = cats => cats.filter(c=>c.activa&&c.tipo==='ingreso'&&(!c.parent_id||cats.some(p=>p.id===c.parent_id&&p.activa)))
export const validPenAccounts = accounts => accounts.filter(c=>c.activa&&c.moneda==='PEN')
export const validPipoRule = (rule,cats,accounts) => !!(validIncomeCategories(cats).some(c=>c.id===rule.category)&&validPenAccounts(accounts).some(c=>c.id===rule.account))
