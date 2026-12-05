import test from 'node:test'
import assert from 'node:assert/strict'

import {
 preparePipoCloudMessages,
 requestPipo
} from '../src/lib/pipoCloud.mjs'

import {
 resolveFinanceQuery
} from './pipoFinance.mjs'

test('previous financial answers are omitted from cloud context',()=>{
 const history=[
  {role:'user',content:'Cuanto gaste este mes'},
  {
   role:'assistant',
   content:'Gastaste S/ 1250.00. CUENTA_PRIVADA'
  },
  {role:'user',content:'Y el mes pasado'}
 ]

 const output=preparePipoCloudMessages(history)
 const serialized=JSON.stringify(output)

 assert.doesNotMatch(serialized,/1250/)
 assert.doesNotMatch(serialized,/CUENTA_PRIVADA/)

 assert.equal(
  output[1].content,
  '[Respuesta anterior omitida]'
 )

 assert.equal(output[0].content,history[0].content)
 assert.equal(output[2].content,history[2].content)
})

test('privacy preparation does not modify the original conversation',()=>{
 const history=[
  {role:'user',content:'Mis gastos'},
  {role:'assistant',content:'S/ 500.00'}
 ]

 const original=structuredClone(history)

 const output=preparePipoCloudMessages(history)

 assert.deepEqual(history,original)
 assert.notEqual(output,history)
 assert.notEqual(output[1],history[1])
})

test('cloud context strips unnecessary message metadata',()=>{
 const output=preparePipoCloudMessages([
  {
   role:'user',
   content:'Mis gastos',
   user_id:'PRIVATE_USER',
   email:'private@example.invalid'
  },
  {
   role:'assistant',
   content:'PRIVATE_ANSWER',
   token:'PRIVATE_TOKEN',
   created_at:'PRIVATE_TIMESTAMP'
  }
 ])

 for(const message of output){
  assert.deepEqual(
   Object.keys(message).sort(),
   ['content','role']
  )
 }

 assert.doesNotMatch(
  JSON.stringify(output),
  /PRIVATE_|private@example/
 )
})

test('financial follow-ups preserve the same interpreted query',()=>{
 const conversations=[
  [
   {role:'user',content:'Cuanto gaste este mes'},
   {role:'assistant',content:'S/ 250.00'},
   {role:'user',content:'Y el mes pasado'}
  ],
  [
   {role:'user',content:'Mi presupuesto'},
   {role:'assistant',content:'S/ 1000.00'},
   {role:'user',content:'Cuanto me queda'}
  ],
  [
   {role:'user',content:'Cuanto me falta para comprar una laptop'},
   {role:'assistant',content:'S/ 800.00'},
   {role:'user',content:'Cuanto deberia ahorrar en 10 semanas'}
  ],
  [
   {role:'user',content:'Como van mis metas de ahorro'},
   {role:'assistant',content:'Tienes 3 metas'},
   {role:'user',content:'Que me recomiendas hacer'}
  ]
 ]

 for(const conversation of conversations){
  const original=resolveFinanceQuery(conversation)

  assert.ok(original)

  assert.deepEqual(
   resolveFinanceQuery(
    preparePipoCloudMessages(conversation)
   ),
   original
  )
 }
})

test('assistant receipts are not included in the prepared request',async()=>{
 const messages=preparePipoCloudMessages([
  {role:'user',content:'Registra mi gasto'},
  {role:'assistant',content:'PRIVATE_FINANCIAL_RECEIPT'},
  {role:'user',content:'Mis gastos'}
 ])

 let calls=0

 const response=await requestPipo(
  'https://glacio.example/api/pipo/chat',
  {
   method:'POST',
   headers:{
    Authorization:'Bearer test.token',
    'Content-Type':'application/json'
   },
   body:JSON.stringify({messages})
  },
  async(url,options)=>{
   calls++

   assert.equal(options.redirect,'error')
   assert.equal(options.cache,'no-store')

   assert.doesNotMatch(
    options.body,
    /PRIVATE_FINANCIAL_RECEIPT/
   )

   assert.equal(
    JSON.parse(options.body).messages[2].content,
    'Mis gastos'
   )

   return new Response(
    '{"text":"Respuesta de prueba"}\n{"done":true}\n',
    {
     headers:{
      'Content-Type':'application/x-ndjson'
     }
    }
   )
  }
 )

 assert.equal(response.status,200)
 assert.equal(calls,1)
})