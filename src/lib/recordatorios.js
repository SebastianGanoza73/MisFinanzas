export const fechaLocal=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
export const fechaObj=s=>new Date(...s.split('-').map((n,i)=>Number(n)-(i===1?1:0)))
export const hoy=()=>fechaLocal(new Date())
export function sumarDias(s,n){const d=fechaObj(s);d.setDate(d.getDate()+n);return fechaLocal(d)}
export const distancia=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000)
export const frecuencias={unico:'Una vez',mensual:'Mensual',semanal:'Semanal',quincenal:'Cada 15 días',anual:'Anual'}
export const tipos={pago:'Tengo que pagar',cobro:'Me tienen que pagar',otro:'Otra cosa'}
export function fechaMes(y,m,dia){return fechaLocal(new Date(y,m,Math.min(dia,new Date(y,m+1,0).getDate())))}
export function proximoMensual(dia,base=hoy()){const d=fechaObj(base);const f=fechaMes(d.getFullYear(),d.getMonth(),dia);return f>=base?f:fechaMes(d.getFullYear(),d.getMonth()+1,dia)}
export function siguiente(r){if(r.frecuencia==='semanal'||r.frecuencia==='quincenal')return sumarDias(r.vencimiento,r.frecuencia==='semanal'?7:15);const d=fechaObj(r.vencimiento);return fechaMes(d.getFullYear(),d.getMonth()+(r.frecuencia==='anual'?12:1),r.dia_ancla)}
export const inicial=()=>({nombre:'',tipo:'pago',monto:'',moneda:'PEN',frecuencia:'mensual',vencimiento:hoy(),dia_ancla:Number(hoy().slice(8)),aviso_dias:0,nota:''})
export function interpretar(texto,base=hoy()){
 const t=texto.trim(), low=t.toLowerCase();const f={...inicial(),frecuencia:'unico',vencimiento:'',nota:t};
 f.tipo=/me (?:deben|pagan|tienen que pagar)|cobrar|recibir/.test(low)?'cobro':/pagar|pago|netflix|alquiler|suscrip/.test(low)?'pago':'otro';
 const dia=t.match(/(?:cada\s+(?:d[ií]a\s+)?|el\s+d[ií]a\s+)(\d{1,2})(?:\s+de)?\s*(?:cada\s+|del\s+)?mes/i);
 const monto=t.match(/(?:S\s*\/\s*|USD\s*|\$\s*)(\d+(?:[.,]\d{1,2})?)/i)||t.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:soles|d[oó]lares)/i)||t.match(/^\s*(\d+(?:[.,]\d{1,2})?)\s+/);
 if(monto)f.monto=monto[1].replace(',','.');if(/USD|\$|d[oó]lares/i.test(t))f.moneda='USD';
 if(dia&&Number(dia[1])>=1&&Number(dia[1])<=31){f.frecuencia='mensual';f.dia_ancla=Number(dia[1]);f.vencimiento=proximoMensual(f.dia_ancla,base)}else if(/mañana/i.test(t))f.vencimiento=sumarDias(base,1);else if(/\bhoy\b/i.test(t))f.vencimiento=base;else {const iso=t.match(/\b\d{4}-\d{2}-\d{2}\b/);if(iso)f.vencimiento=iso[0]}
 if(!dia){if(/semanal|cada semana/i.test(t))f.frecuencia='semanal';else if(/quincenal|cada 15 d[ií]as/i.test(t))f.frecuencia='quincenal';else if(/anual|cada año/i.test(t))f.frecuencia='anual';else if(/mensual|cada mes/i.test(t))f.frecuencia='mensual';if(f.vencimiento)f.dia_ancla=Number(f.vencimiento.slice(8));}
 if(f.tipo==='otro'&&monto)f.tipo='pago';
 f.nombre=t.replace(monto?.[0]||'\u0000','').replace(dia?.[0]||'\u0000','').replace(/recu[eé]rdame|tengo que pagar|me tienen que pagar|me deben|pagar|cobrar|recibir|cada semana|cada mes|cada año|cada 15 d[ií]as|mensual|semanal|quincenal|anual|mañana|\bhoy\b|\d{4}-\d{2}-\d{2}/gi,'').replace(/^\s*(de|el|la)\s+/i,'').trim().slice(0,80);return f;
}
