export function mesLima(){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit'}).formatToParts(new Date());return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value}
export const cents = n => Math.round(Number(n||0)*100)
export const money = n => new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(n/100)
export function calcular(plan,presupuesto,real){
 const i=cents(plan.ingresos_previstos),a=cents(plan.ahorro_previsto),g=presupuesto==null?null:cents(presupuesto)
 const ri=cents(real.ingresos),rg=cents(real.gastos),ra=cents(real.ahorro)
 return {i,a,g,margen:g===null?null:i-g-a,ri,rg,ra,resultado:ri-rg-ra,pendiente:Math.max(0,a-ra)}
}
export function evaluarMetas(metas,ahorro,periodo){
 const [y,m]=periodo.split('-').map(Number)
 const filas=metas.map(x=>{const falta=Math.max(0,cents(x.objetivo)-cents(x.reservado));const f=x.fecha_objetivo;const meses=f?Math.max(1,(Number(f.slice(0,4))-y)*12+Number(f.slice(5,7))-m+1):null;return {...x,falta,necesario:meses===null?null:Math.ceil(falta/meses),mesesSolo:ahorro>0?Math.ceil(falta/ahorro):null}}).filter(x=>x.falta>0)
 return {filas,total:filas.reduce((s,x)=>s+(x.necesario||0),0)}
}
