import test from 'node:test'
import assert from 'node:assert/strict'

import {createPipoCloud} from './pipoCloud.mjs'
import {
 createGeminiDemo,
 GEMINI_DEMO_PROMPT
} from './pipoGemini.mjs'

const db='https://db.example'
const host='https://glacio.example'

const authUrl=db+'/auth/v1/user'

const userQuotaUrl=
 db+'/rest/v1/rpc/pipo_consultar_cuota_v5'

const geminiQuotaUrl=
 db+'/rest/v1/rpc/pipo_consultar_cuota_gemini_v5'

const googleOrigin=
 'https://generativelanguage.googleapis.com'

const publicKey='sb_publishable_glacio_test_only'

const userA='12345678-1234-1234-1234-123456789abc'
const userB='22345678-1234-1234-1234-123456789abc'

function request(token='Bearer user.a'){
 return new Request(host+'/api/pipo/chat',{
  method:'POST',

  headers:{
   Authorization:token,
   'Content-Type':'application/json'
  },

  body:JSON.stringify({
   messages:[
    {role:'user',content:'PRIVATE_FINANCIAL_DATA'},
    {role:'assistant',content:'PRIVATE_HISTORY'},
    {role:'user',content:'Probar Gemini'}
   ]
  })
 })
}

function createHandler(fetchImpl,overrides={}){
 return createPipoCloud({
  supabaseUrl:db,
  anonKey:publicKey,
  geminiPreview:true,
  geminiKey:'fake-gemini-key',
  fetchImpl,
  ...overrides
 })
}

function providerResponse(){
 return Response.json({
  candidates:[
   {
    content:{
     parts:[
      {text:'Choca esa aleta'}
     ]
    }
   }
  ]
 })
}

test('global Gemini quota is shared across independent PIPO instances',async()=>{
 let available=true
 let providerCalls=0
 let quotaCalls=0

 const fetchImpl=async(url,options)=>{
  if(url===authUrl){
   const id=options.headers.Authorization==='Bearer user.a'
    ?userA
    :userB

   return Response.json({id})
  }

  if(url===userQuotaUrl){
   return Response.json(true)
  }

  if(url===geminiQuotaUrl){
   quotaCalls++

   assert.equal(options.method,'POST')
   assert.equal(options.headers.apikey,publicKey)
   assert.equal(options.redirect,'error')
   assert.deepEqual(JSON.parse(options.body),{})

   assert.ok([
    'Bearer user.a',
    'Bearer user.b'
   ].includes(options.headers.Authorization))

   if(!available)return Response.json(false)

   available=false

   return Response.json(true)
  }

  assert.equal(new URL(url).origin,googleOrigin)

  providerCalls++

  assert.equal(options.redirect,'error')

  assert.deepEqual(
   Object.keys(options.headers).sort(),
   ['Content-Type','x-goog-api-key']
  )

  const body=JSON.parse(options.body)

  assert.deepEqual(
   body.contents,
   [{parts:[{text:GEMINI_DEMO_PROMPT}]}]
  )

  assert.equal(
   body.generationConfig.maxOutputTokens,
   160
  )

  return providerResponse()
 }

 const instanceA=createHandler(fetchImpl)
 const instanceB=createHandler(fetchImpl)

 const responses=await Promise.all([
  instanceA(request('Bearer user.a')),
  instanceB(request('Bearer user.b'))
 ])

 assert.deepEqual(
  responses.map(r=>r.status).sort((a,b)=>a-b),
  [200,429]
 )

 assert.equal(quotaCalls,2)
 assert.equal(providerCalls,1)
})

test('unauthorized tester or exhausted global quota cannot reach Gemini',async()=>{
 const calls=[]

 const handle=createHandler(async url=>{
  calls.push(url)

  if(url===authUrl)return Response.json({id:userA})

  if(url===userQuotaUrl)return Response.json(true)

  if(url===geminiQuotaUrl)return Response.json(false)

  throw Error('Unexpected provider request')
 })

 const response=await handle(request())

 assert.equal(response.status,429)

 assert.deepEqual(calls,[
  authUrl,userQuotaUrl,geminiQuotaUrl
 ])
})

test('invalid or unavailable Gemini quota fails closed',async()=>{
 const failures=[
  ()=>new Response(null,{status:403}),
  ()=>new Response(null,{status:500}),
  ()=>Response.json(null),
  ()=>Response.json('true'),
  ()=>Response.json({allowed:true}),
  ()=>new Response('invalid JSON'),
  ()=>{throw Error('Network failure')}
 ]

 for(const failure of failures){
  const calls=[]

  const handle=createHandler(async url=>{
   calls.push(url)

   if(url===authUrl)return Response.json({id:userA})

   if(url===userQuotaUrl)return Response.json(true)

   if(url===geminiQuotaUrl)return failure()

   throw Error('Unexpected provider request')
  })

  const response=await handle(request())

  assert.equal(response.status,503)

  assert.deepEqual(calls,[
   authUrl,userQuotaUrl,geminiQuotaUrl
  ])
 }
})

test('production or invalid Gemini configuration does not consume global quota',async()=>{
 for(const overrides of [
  {geminiPreview:false},
  {geminiKey:''},
  {geminiModel:'invalid/model'}
 ]){
  const calls=[]

  const handle=createHandler(async url=>{
   calls.push(url)

   if(url===authUrl)return Response.json({id:userA})

   if(url===userQuotaUrl)return Response.json(true)

   throw Error('Unexpected Gemini request')

  },overrides)

  const response=await handle(request())

  assert.equal(response.status,200)

  assert.deepEqual(calls,[
   authUrl,userQuotaUrl
  ])
 }
})

test('direct Gemini helper cannot bypass quota reservation',async()=>{
 let providerCalls=0

 const demo=createGeminiDemo({
  apiKey:'fake',
  preview:true,

  fetchImpl:async()=>{
   providerCalls++

   return providerResponse()
  }
 })

 await assert.rejects(
  demo(),
  {status:503}
 )

 await assert.rejects(
  demo({reserve:async()=>false}),
  {status:429}
 )

 await assert.rejects(
  demo({reserve:async()=>'true'}),
  {status:503}
 )

 assert.equal(providerCalls,0)
})

test('cancelled request cannot contact Gemini after reservation',async()=>{
 const controller=new AbortController()

 let providerCalls=0

 const demo=createGeminiDemo({
  apiKey:'fake',
  preview:true,

  fetchImpl:async()=>{
   providerCalls++

   return providerResponse()
  }
 })

 await assert.rejects(
  demo({
   signal:controller.signal,

   reserve:async()=>{
    controller.abort()

    return true
   }
  }),

  {status:503}
 )

 assert.equal(providerCalls,0)
})

test('provider failure does not retry or refund consumed quota',async()=>{
 let reservations=0
 let providerCalls=0

 const fetchImpl=async url=>{
  if(url===authUrl)return Response.json({id:userA})

  if(url===userQuotaUrl)return Response.json(true)

  if(url===geminiQuotaUrl){
   reservations++

   return Response.json(reservations===1)
  }

  assert.equal(new URL(url).origin,googleOrigin)

  providerCalls++

  return new Response(
   'PRIVATE_PROVIDER_ERROR',
   {status:500}
  )
 }

 const instanceA=createHandler(fetchImpl)
 const instanceB=createHandler(fetchImpl)

 const first=await instanceA(request())

 assert.equal(first.status,200)

 assert.doesNotMatch(
  await first.text(),
  /PRIVATE_PROVIDER_ERROR/
 )

 const second=await instanceB(request())

 assert.equal(second.status,429)

 assert.equal(providerCalls,1)
 assert.equal(reservations,2)
})