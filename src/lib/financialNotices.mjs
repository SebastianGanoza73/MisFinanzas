// Legacy notification rows contain only a title/body, so never guess an entity ID.
export function noticeDestination(event){
 const title=String(event?.titulo||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 if(/recordatorio|vencimiento|pago/.test(title))return {to:'/recordatorios?tab=recordatorios',label:'Ver recordatorios',type:'reminder'}
 if(/meta|ahorro/.test(title))return {to:'/metas-ahorro',label:'Ver metas',type:'goal'}
 if(/presupuesto/.test(title))return {to:'/presupuestos',label:'Ver presupuestos',type:'budget'}
 return null
}
