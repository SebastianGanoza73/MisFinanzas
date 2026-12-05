import test from 'node:test'
import assert from 'node:assert/strict'
import {createPipoCloud} from './pipoCloud.mjs'
import {createGeminiDemo,GEMINI_DEMO_PROMPT} from './pipoGemini.mjs'
import {financeIntent} from './pipoFinance.mjs'
import {parseAction,suggestedCategory} from '../src/lib/pipoActions.mjs'
const userId='12345678-1234-1234-1234-123456789abc'
const req=(messages,token='Bearer example.token')=>new Request('https://glacio.example/api/pipo/chat',{method:'POST',headers:{Authorization:token,'Content-Type':'application/json'},body:JSON.stringify({messages,displayName:'PERSONAL_NAME'})})
const extract=async r=>JSON.parse((await r.text()).split('\n')[0]).text
test('Gemini only receives fixed synthetic prompt, never conversation, name, JWT or database rows',async()=>{
 const calls=[];const fetchImpl=async(url,opts)=>{calls.push([url,opts]);if(url.endsWith('/auth/v1/user'))return Response.json({id:userId});if(url.endsWith('/rest/v1/rpc/pipo_consultar_cuota_v5'))return Response.json(true);if(url.endsWith('/rest/v1/rpc/pipo_consultar_cuota_gemini_v5'))return Response.json(true);assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent');assert.deepEqual(Object.keys(opts.headers).sort(),['Content-Type','x-goog-api-key']);assert.equal(opts.headers['x-goog-api-key'],'fake');assert.deepEqual(JSON.parse(opts.body).contents,[{parts:[{text:GEMINI_DEMO_PROMPT}]}]);assert.equal(opts.redirect,'error');return Response.json({candidates:[{content:{parts:[{text:'¡Choca esa aleta!'}]}}]})}
 const h=createPipoCloud({supabaseUrl:'https://db.example',anonKey:'sb_publishable_glacio_test_only',geminiKey:'fake',geminiPreview:true,fetchImpl})
 const m=[{role:'user',content:'PRIVATE_AMOUNT 1234'},{role:'assistant',content:'PRIVATE_FINANCE'},{role:'user',content:'Probar Gemini'}]
 assert.match(await extract(await h(req(m))),/Prueba de Gemini correcta/);assert.equal(calls.length,4)
 assert.match(await extract(await h(req(m))),/pausa/);assert.equal(calls.length,6)
 assert.match(await extract(await h(req([{role:'user',content:'Sabes nadar?'}]))),/mascota pingüino/);assert.equal(calls.length,8)
 assert.equal((await h(req(m,''))).status,401);assert.equal(calls.length,8)
})
test('Gemini fails closed without Preview or key, and does not echo provider error',async()=>{
 const fail=()=>{throw Error('unexpected')};assert.match(await createGeminiDemo({apiKey:'fake',fetchImpl:fail})(),/solo está disponible/);assert.match(await createGeminiDemo({preview:true,fetchImpl:fail})(),/solo está disponible/)
 const demo=createGeminiDemo({apiKey:'fake',preview:true,fetchImpl:async()=>new Response('SECRET_PROVIDER_RESPONSE',{status:403})});const answer=await demo({reserve:async()=>true});assert.match(answer,/HTTP 403/);assert.doesNotMatch(answer,/SECRET_PROVIDER_RESPONSE/)
})
test('reported cloud query variants recognize income and goals',()=>{assert.equal(financeIntent('¿Cuánto dinero recibí este mes?'),'income');assert.equal(financeIntent('- ¿Cómo van mis metas de ahorro?'),'goals');assert.equal(financeIntent('¿Cuánto dinero he recibido este mes?'),'income');assert.equal(financeIntent('Si gano 500 soles'),null)})
test('past relative dates use Lima calendar and do not authorize rapid save',()=>{const now=new Date('2026-12-05T04:00:00Z');const a=parseAction('Gasté 8 soles en transporte ayer',now);assert.equal(a.date,'2026-12-03');assert.equal(a.descripcion,'Transporte');assert.equal(a.rapid,false);assert.equal(parseAction('Anteayer recibí 50 soles por Yape',now).date,'2026-12-02');assert.equal(parseAction('Gasté 8 soles ayer anteayer',now),null);assert.equal(parseAction('Gasté 8 soles mañana',now),null);assert.equal(parseAction('No gasté 8 soles ayer',now),null)})
test('unknown income prefers unique other income and explicit salary only suggests salary',()=>{const cs=[{id:'s',tipo:'ingreso',nombre:'Sueldo'},{id:'o',tipo:'ingreso',nombre:'Otros ingresos'},{id:'t',tipo:'egreso',nombre:'Transporte'}];assert.equal(suggestedCategory(parseAction('Recibí 50 soles por Yape'),cs),'o');assert.equal(suggestedCategory(parseAction('Recibí 50 soles de sueldo'),cs),'s');assert.equal(suggestedCategory(parseAction('Recibí 50 soles por Yape'),[cs[0]]),'');assert.equal(suggestedCategory(parseAction('Gasté 8 soles en transporte'),cs),'t')})
