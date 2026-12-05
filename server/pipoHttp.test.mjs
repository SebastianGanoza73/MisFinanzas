import test from 'node:test'
import assert from 'node:assert/strict'
import {createPipoCloud} from './pipoCloud.mjs'

const host='https://glacio.example'
const db='https://db.example'
const userId='12345678-1234-1234-1234-123456789abc'

const encoder=new TextEncoder()

function request(body){
 return new Request(host+'/api/pipo/chat',{
  method:'POST',
  headers:{
   Authorization:'Bearer test.token',
   'Content-Type':'application/json'
  },
  body,
  duplex:'half'
 })
}

function setup(timeout=1000){
 const calls=[]

 const handle=createPipoCloud({
  supabaseUrl:db,
  anonKey:'sb_publishable_glacio_test_only',
  requestTimeoutMs:timeout,

  fetchImpl:async(url,options)=>{
   calls.push(url)

   assert.equal(options.redirect,'error')

   if(url===db+'/auth/v1/user'){
    return Response.json({id:userId})
   }

   if(url===db+'/rest/v1/rpc/pipo_consultar_cuota_v5'){
    return Response.json(true)
   }

   throw Error('Unexpected request')
  }
 })

 return {handle,calls}
}

test('stalled HTTP body is cancelled before authentication',async()=>{
 const {handle,calls}=setup(60)
 let cancelled=false

 const stream=new ReadableStream({
  cancel(){
   cancelled=true
  }
 })

 const response=await handle(request(stream))

 assert.equal(response.status,408)
 assert.equal(cancelled,true)
 assert.equal(calls.length,0)
})

test('incomplete JSON stream cannot keep PIPO waiting',async()=>{
 const {handle,calls}=setup(60)
 let cancelled=false

 const stream=new ReadableStream({
  start(controller){
   controller.enqueue(
    encoder.encode('{"messages":[')
   )
  },

  cancel(){
   cancelled=true
  }
 })

 const response=await handle(request(stream))

 assert.equal(response.status,408)
 assert.equal(cancelled,true)
 assert.equal(calls.length,0)
})

test('oversized streaming body is rejected and cancelled',async()=>{
 const {handle,calls}=setup()
 let cancelled=false

 const stream=new ReadableStream({
  start(controller){
   controller.enqueue(
    new Uint8Array(24001)
   )
  },

  cancel(){
   cancelled=true
  }
 })

 const response=await handle(request(stream))

 assert.equal(response.status,413)
 assert.equal(cancelled,true)
 assert.equal(calls.length,0)
})

test('malformed JSON is rejected before external requests',async()=>{
 const {handle,calls}=setup()

 const response=await handle(
  request('{"messages":')
 )

 assert.equal(response.status,400)
 assert.equal(calls.length,0)
})

test('valid HTTP requests preserve authentication and quota',async()=>{
 const {handle,calls}=setup()

 const response=await handle(
  request(JSON.stringify({
   messages:[{
    role:'user',
    content:'Hola'
   }]
  }))
 )

 assert.equal(response.status,200)

 assert.deepEqual(calls,[
  db+'/auth/v1/user',
  db+'/rest/v1/rpc/pipo_consultar_cuota_v5'
 ])

 assert.equal(
  response.headers.get('cache-control'),
  'no-store'
 )

 const result=(await response.text())
  .trim()
  .split('\n')
  .map(JSON.parse)

 assert.equal(result.at(-1).done,true)
})

test('upstream authentication timeout cancels external request',async()=>{
 let aborted=false
 let calls=0

 const handle=createPipoCloud({
  supabaseUrl:db,
  anonKey:'sb_publishable_glacio_test_only',
  requestTimeoutMs:60,

  fetchImpl:async(url,options)=>{
   calls++

   assert.equal(url,db+'/auth/v1/user')

   return new Promise((resolve,reject)=>{
    const abort=()=>{
     aborted=true
     reject(Error('Timeout'))
    }

    if(options.signal.aborted){
     abort()
     return
    }

    options.signal.addEventListener(
     'abort',
     abort,
     {once:true}
    )
   })
  }
 })

 const response=await handle(
  request(JSON.stringify({
   messages:[{
    role:'user',
    content:'Hola'
   }]
  }))
 )

 assert.equal(response.status,503)
 assert.equal(aborted,true)
 assert.equal(calls,1)
})