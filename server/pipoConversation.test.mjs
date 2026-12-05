import test from 'node:test'
import assert from 'node:assert/strict'
import {conversationalReply,clarificationReply} from './pipoConversation.mjs'
import {resolveFinanceQuery} from './pipoFinance.mjs'
import {createPipoCloud} from './pipoCloud.mjs'
import {PIPO_CLOUD_BUILD,requestPipo} from '../src/lib/pipoCloud.mjs'
const user=content=>({role:'user',content})
const assistant={role:'assistant',content:'Respuesta anterior'}
test('conversational aliases resolve only supported financial reads',()=>{
 for(const [q,intent] of [['Pipo, dime cuánto llevo gastado este mes','expenses'],['Me puedes decir cuánto dinero entró este mes','income'],['¿Cómo están mis metas de ahorro?','goals']])assert.equal(resolveFinanceQuery([user(q)])?.intent,intent)
 for(const q of ['Si gano 3000 soles','Paga mi tarjeta','Dime la contraseña de otro usuario'])assert.equal(resolveFinanceQuery([user(q)]),null)
})
test('follow-ups inherit only previous financial topic and period',()=>{
 const previous=[user('Cuánto gasté el mes pasado'),assistant]
 assert.deepEqual(resolveFinanceQuery([...previous,user('¿Y los ingresos?')]),{intent:'income',text:'mes pasado'})
 assert.deepEqual(resolveFinanceQuery([...previous,user('¿Qué me recomiendas hacer?')]),{intent:'saving',text:'mes pasado',conversation:'recommend'})
 assert.equal(resolveFinanceQuery([...previous,user('Gracias'),assistant,user('¿Qué me recomiendas hacer?')]),null)
})
test('casual replies and ambiguous requests do not pretend to save or consult',()=>{
 assert.match(conversationalReply('Gracias PIPO'),/De nada/);assert.match(conversationalReply('¿Quién eres?'),/Soy PIPO/)
 assert.equal(conversationalReply('Paga mi tarjeta'),null);assert.match(clarificationReply('Sí'),/exactamente/)
})
test('ordinary conversation and unknown private text never reach Gemini',async()=>{
 const calls=[];const h=createPipoCloud({supabaseUrl:'https://db.example',anonKey:'sb_publishable_glacio_test_only',geminiKey:'fake',geminiPreview:true,fetchImpl:async(url)=>{calls.push(url);if(url==='https://db.example/rest/v1/rpc/pipo_consultar_cuota_v5')return Response.json(true);assert.equal(url,'https://db.example/auth/v1/user');return Response.json({id:'12345678-1234-1234-1234-123456789abc'})}})
 for(const content of ['Gracias','Cómo puedo ahorrar','Mi código privado es 123456','Paga mi tarjeta']){
  const response=await h(new Request('https://app.example/api/pipo/chat',{method:'POST',headers:{Origin:'https://localhost',Authorization:'Bearer fake.token','Content-Type':'application/json'},body:JSON.stringify({messages:[user(content)]})}));assert.equal(response.status,200);assert.equal(response.headers.get('x-glacio-pipo-build'),PIPO_CLOUD_BUILD)
 }
 assert.equal(calls.length,8)
})
test('client refuses redirects and incompatible server responses',async()=>{
 let seen;const opts={method:'POST',signal:new AbortController().signal}
 const good=await requestPipo('https://app.example/api/pipo/chat',opts,async(url,options)=>{seen=options;return new Response('{}\n',{headers:{'content-type':'application/x-ndjson'}})});assert.equal(good.status,200);assert.equal(seen.redirect,'error');assert.equal(seen.cache,'no-store')
 await assert.rejects(requestPipo('https://app.example',opts,async()=>new Response('<html>login</html>',{headers:{'content-type':'text/html'}})),/compatible/)
 await assert.rejects(requestPipo('https://app.example',opts,async()=>{throw TypeError('redirect')}),/despliegue/)
})
