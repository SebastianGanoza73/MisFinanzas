import test from 'node:test'
import assert from 'node:assert/strict'
import {parseAction,actionPayload,actionReceipt,limaToday,duplicateCandidates,archiveCandidates} from '../src/lib/pipoActions.mjs'
const now=new Date('2026-12-01T03:00:00Z'),today='2026-11-30'
test('local calendar and explicit financial drafts',()=>{
 assert.equal(limaToday(now),today)
 const a=parseAction('PIPO, gasté 25 soles en hamburguesas con Yape.',now);assert.equal(a.kind,'movement');assert.equal(a.tipo,'egreso');assert.equal(a.monto,'25');assert.equal(a.account,'Yape');assert.equal(a.date,today)
 assert.equal(parseAction('Recibí 150 soles por Yape',now).tipo,'ingreso')
 assert.equal(parseAction('Quiero crear una tarjeta de crédito Saga Falabella de 3000 soles',now).linea_credito,'3000')
 assert.equal(parseAction('Crea una meta para iPhone de 3500 soles',now).nombre,'iPhone')
 assert.equal(parseAction('Crea un presupuesto mensual de 800 soles',now).periodo,'2026-11-01')
})
test('hypothetical, read, unsupported and ambiguous intents',()=>{
 for(const q of ['Si gasto 25 soles','No registres un gasto','¿Cuánto gasté este mes?','Borra una cuenta','Quiero transferir 25 soles','Gasté 25 soles mañana','Gasté 20 dólares','Crea un presupuesto para delivery de 300 soles'])assert.equal(parseAction(q,now),null,q)
 assert.equal(parseAction('Gasté 20 y 30 soles',now).monto,'')
 assert.equal(parseAction('Gasté 3,000 soles',now).monto,'')
})
const a=parseAction('Gasté 25 soles con Yape',now),fields={monto:'25.10',categoria_id:'c',cuenta_id:'y',descripcion:'Almuerzo',fecha:today},ctx={today,categories:[{id:'c',tipo:'egreso',activa:true}],accounts:[{id:'y',activa:true,moneda:'PEN'}]}
test('movement payload verifies category and owned eligible account options',()=>{
 const p=actionPayload(a,fields,ctx);assert.equal(p.table,'movimientos');assert.equal(p.data.monto,25.1);assert.equal(p.data.cuenta_id,'y');assert.equal(p.data.tipo,'egreso');assert.ok(!('user_id' in p.data));assert.ok(!('id' in p.data))
 for(const bad of [{monto:'-1'},{monto:'0'},{monto:'0.001'},{monto:'1e3'},{cuenta_id:'other'},{categoria_id:'other'},{fecha:'2026-12-01'},{fecha:'2026-11-31'}])assert.throws(()=>actionPayload(a,{...fields,...bad},ctx))
 assert.throws(()=>actionPayload(a,fields,{...ctx,categories:[{id:'c',tipo:'ingreso',activa:true}]}))
 assert.throws(()=>actionPayload(a,fields,{...ctx,categories:[{id:'c',tipo:'egreso',activa:true,parent_id:'p'},{id:'p',activa:false}]}))
 assert.throws(()=>actionPayload(a,fields,{...ctx,accounts:[{id:'y',activa:false,moneda:'PEN'}]}))
})
test('account, goal, budget payloads use existing app schema and never overwrite',()=>{
 const acc=parseAction('Crea una tarjeta de crédito Falabella de 3000 soles',now);const p=actionPayload(acc,{...acc,moneda:'PEN'},{today});assert.equal(p.table,'cuentas');assert.equal(p.data.tipo,'otros');assert.equal(p.data.clase_tarjeta,'credito');assert.equal(p.data.linea_credito,3000);assert.equal(p.data.ultimos_digitos,null)
 const g=parseAction('Crea una meta para iPhone de 3500 soles',now);assert.equal(actionPayload(g,g,{today}).data.monto_objetivo,3500)
 const b=parseAction('Crea un presupuesto mensual de 100 soles',now);assert.equal(actionPayload(b,b,{today}).data.periodo,'2026-11-01');assert.throws(()=>actionPayload(b,b,{today:'2026-12-01'}))
 assert.match(actionReceipt(a,{monto:25}),/S\/ 25\.00/);assert.match(actionReceipt(a,{monto:25}),/ninguna operación bancaria/)
})

test('descriptions avoid repeating amount and payment method',()=>{
 assert.equal(parseAction('PIPO, gasté 25 soles en hamburguesas con Yape.',now).descripcion,'Hamburguesas')
 assert.equal(parseAction('Recibí 150 soles por Yape.',now).descripcion,'Ingreso recibido')
 assert.equal(parseAction('Gasté 35 soles en pollo a la brasa.',now).descripcion,'Pollo a la brasa')
})
test('archive and budget update are explicit review intents',()=>{
 assert.equal(parseAction('Puedes borrar mi tarjeta de crédito de CMR Falabella?',now).kind,'archive')
 assert.equal(parseAction('Actualiza mi presupuesto a 800 soles',now).monto,'800')
 assert.equal(parseAction('Borra todas las tarjetas',now),null)
})
test('potential duplicates and unambiguous archival candidates',()=>{
 const rows=[{id:'1',nombre:'Saga Falabella',entidad:'Falabella',clase_tarjeta:'credito',moneda:'PEN',activa:true},{id:'2',nombre:'CMR Falabella',entidad:'Falabella',clase_tarjeta:'credito',moneda:'PEN',activa:true},{id:'3',nombre:'Falabella',entidad:'Falabella',clase_tarjeta:'debito',moneda:'PEN',activa:true}]
 assert.equal(duplicateCandidates('account',{nombre:'CMR Falabella',entidad:'Falabella',clase_tarjeta:'credito',moneda:'PEN'},rows).length,2)
 assert.deepEqual(archiveCandidates('cmr falabella',rows).map(r=>r.id),['2'])
 assert.equal(duplicateCandidates('goal',{nombre:'iPhone'},[{nombre:'Iphone'}]).length,1)
})

 test('rapid movement requires explicit authorization and unique category',async()=>{const {parseRapidMovement,suggestedCategory}=await import('../src/lib/pipoActions.mjs');const a=parseAction('gaste 150 en perifiericos para mi computrador, utilice yape registralo',now);assert.equal(a.rapid,true);assert.equal(a.account.toLowerCase(),'yape');assert.equal(a.descripcion,'Periféricos para mi computador');assert.equal(suggestedCategory(a,[{id:'t',nombre:'Tecnología',tipo:'egreso',activa:true}]),'t');assert.equal(parseRapidMovement('gaste 150 en comida con yape'),null);assert.equal(parseRapidMovement('no gaste 150 en comida con yape registralo'),null);assert.equal(parseRapidMovement('gaste 150 en comida con yape o plin registralo'),null);assert.equal(suggestedCategory(a,[{id:'t',nombre:'Tecnología',tipo:'egreso',activa:true},{id:'u',nombre:'Tecnología',tipo:'egreso',activa:true}]),'')})

test('description correction preserves unrelated words',()=>{assert.equal(parseAction('Gasté 10 soles en teclados con Yape',now).descripcion,'Teclados')})
