import test from 'node:test'
import assert from 'node:assert/strict'
import {financeIntent,resolveFinanceQuery,financialAnswer} from './pipoFinance.mjs'
const chain=(...questions)=>questions.flatMap((content,i)=>i===questions.length-1?[{role:'user',content}]:[{role:'user',content},{role:'assistant',content:'Respuesta'}])
test('actual savings concerns route to verified financial tools',()=>{
 for(const q of ['PIPO, siento que no ahorro nada','Si bueno algo estresado por mi plan financiero, siento que no ahorro nada','Complicado PIPO ya no alcanza ni para el agua','No estoy ahorrando nada'])assert.equal(financeIntent(q),'saving',q)
 for(const q of ['Si no ahorro nada','Si gano 2000 soles ¿cuánto ahorro?','Crea un presupuesto de 400 soles','Hola'])assert.equal(financeIntent(q),null,q)
})
test('follow-ups preserve period and do not revive abandoned topics',()=>{
 assert.deepEqual(resolveFinanceQuery(chain('Mis gastos','¿Y el mes pasado?','¿En qué gasté más?')),{intent:'categories',text:'mes pasado'})
 assert.deepEqual(resolveFinanceQuery(chain('Mi presupuesto del mes pasado','¿Cuánto me queda?')),{intent:'budget',text:'mes pasado'})
 assert.equal(resolveFinanceQuery(chain('Mis gastos','Hola','¿Y el mes pasado?')),null)
 assert.equal(resolveFinanceQuery(chain('¿Cuánto me queda?')).intent,'remaining')
 assert.equal(resolveFinanceQuery(chain('Mi presupuesto','esta semana')).intent,'budgetPeriodClarify')
})
const now=new Date('2026-12-03T03:00:00Z')
const options={intent:'saving',text:'siento que no ahorro nada',userId:'u1',supabaseUrl:'https://example.invalid',anonKey:'public',authorization:'Bearer user.jwt',now}
function fixture(moves,expectedStart='2026-12-01') {return {...options,fetchImpl:async(url,opts)=>{const u=new URL(url);assert.equal(u.searchParams.get('user_id'),'eq.u1');assert.equal(opts.headers.Authorization,'Bearer user.jwt');assert.equal(opts.method,undefined);if(u.pathname.endsWith('/movimientos')){assert.deepEqual(u.searchParams.getAll('fecha'),[`gte.${expectedStart}`,'lte.2026-12-02','lt.2027-01-01']);return new Response(JSON.stringify(moves))}assert.ok(u.pathname.endsWith('/categorias'));return new Response(JSON.stringify([{id:'c',nombre:'Comida'}]))}}}
test('savings analysis distinguishes positive cash flow from actual savings',async()=>{const result=await financialAnswer(fixture([{tipo:'ingreso',monto:300},{tipo:'egreso',monto:115,categoria_id:'c'}]));assert.match(result,/S\/ 185\.00/);assert.match(result,/no demuestra que hayas ahorrado/);assert.match(result,/Comida: S\/ 115\.00/)})
test('empty, negative and failed data do not imply savings',async()=>{assert.match(await financialAnswer(fixture([])),/no hay registros suficientes/);assert.match(await financialAnswer(fixture([{tipo:'ingreso',monto:100},{tipo:'egreso',monto:115,categoria_id:'c'}])),/igualan o superan/);await assert.rejects(financialAnswer({...options,fetchImpl:async()=>new Response('',{status:403})}))})
test('last 7 days uses Lima boundaries across months',async()=>{const result=await financialAnswer({...fixture([{tipo:'ingreso',monto:300}], '2026-11-26'),intent:'monthly',text:'los últimos 7 días'});assert.match(result,/últimos 7 días/);assert.match(result,/S\/ 300\.00/)})
