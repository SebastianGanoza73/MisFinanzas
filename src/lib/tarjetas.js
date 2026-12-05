export const bancos = [
 ['BCP','Banco de Crédito del Perú','#16449A'],['Interbank','Interbank','#00854B'],['BBVA','BBVA Perú','#004481'],['Scotiabank','Scotiabank Perú','#D71920'],['Yape','Yape','#78218E'],['Plin','Plin','#008C96'],['Pichincha','Banco Pichincha','#B88700'],['Falabella','Banco Falabella','#578500'],['BanBif','BanBif','#007CBF'],['Nación','Banco de la Nación','#B91C1C'],['Diners','Diners Club','#174B77'],['IO','IO','#111827'],['Agora','Agora','#1686B0'],['SIP','SIP','#203B70'],['Lemon','Lemon Cash','#146B40'],['Efectivo','Efectivo','#475569'],['Otro','Otro banco o medio','#475569']
]
export const tipos={credito:'Tarjeta de crédito',debito:'Tarjeta de débito',bancaria:'Cuenta bancaria',billetera:'Billetera digital',efectivo:'Efectivo',otros:'Otro medio'}
export const clase=c=>c.clase_tarjeta || ({ahorros:'bancaria',debito:'debito',billetera:'billetera',efectivo:'efectivo'}[c.tipo]||'otros')
export const fechaLocal=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
export const moneda=(n,m='PEN')=>`${m==='USD'?'USD ':'S/ '}${Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}`
export const sumar=ms=>ms.reduce((s,m)=>s+Number(m.monto||0),0)
export function proximoDia(dia,hoy=new Date()){
 if(!dia)return null
 const fecha=(offset)=>{const d=new Date(hoy.getFullYear(),hoy.getMonth()+offset,1);d.setDate(Math.min(Number(dia),new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d}
 return fechaLocal(fecha(0))>=fechaLocal(hoy)?fecha(0):fecha(1)
}
// Solo estimación desde un cierre manual; las entradas ordinarias no son pagos de tarjeta.
export function deuda(c,ms,pagos){
 if(c.deuda_base==null||!c.deuda_fecha||c.moneda!=='PEN')return null
 const hoy=fechaLocal();const despues=m=>m.fecha>c.deuda_fecha&&m.fecha<=hoy
 return Math.round((Number(c.deuda_base)+sumar(ms.filter(m=>m.tipo==='egreso'&&despues(m)))-sumar(pagos.filter(despues)))*100)/100
}
