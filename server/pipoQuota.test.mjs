import test from 'node:test'
import assert from 'node:assert/strict'
import {createPipoCloud} from './pipoCloud.mjs'

const db='https://db.example'
const host='https://glacio.example'
const authUrl=db+'/auth/v1/user'
const quotaUrl=db+'/rest/v1/rpc/pipo_consultar_cuota_v5'

const userA='12345678-1234-1234-1234-123456789abc'
const userB='22345678-1234-1234-1234-123456789abc'

function request(
 content='Hola',
 token='Bearer user.a'
){
 return new Request(host+'/api/pipo/chat',{
  method:'POST',
  headers:{
   Authorization:token,
   'Content-Type':'application/json'
  },
  body:JSON.stringify({
   messages:[{role:'user',content}],
   userId:'untrusted-client-user'
  })
 })
}

function createHandler(fetchImpl){
 return createPipoCloud({
  supabaseUrl:db,
  anonKey:'sb_publishable_glacio_test_only',
  fetchImpl
 })
}

test('distributed quota is shared across independent PIPO instances',async()=>{
 const counters=new Map()

 const fetchImpl=async(url,options)=>{
  const token=options.headers.Authorization

  if(url===authUrl){
   if(token==='Bearer user.a'){
    return Response.json({id:userA})
   }

   if(token==='Bearer user.b'){
    return Response.json({id:userB})
   }

   return new Response(null,{status:401})
  }

  assert.equal(url,quotaUrl)
  assert.equal(options.method,'POST')
  assert.equal(options.redirect,'error')
  assert.equal(options.headers.apikey,'sb_publishable_glacio_test_only')
  assert.deepEqual(JSON.parse(options.body),{})

  const count=counters.get(token)||0

  if(count>=12){
   return Response.json(false)
  }

  counters.set(token,count+1)

  return Response.json(true)
 }

 const instanceA=createHandler(fetchImpl)
 const instanceB=createHandler(fetchImpl)

 for(let i=0;i<6;i++){
  assert.equal(
   (await instanceA(request())).status,
   200
  )

  assert.equal(
   (await instanceB(request())).status,
   200
  )
 }

 assert.equal(
  (await instanceA(request())).status,
  429
 )

 assert.equal(
  (await instanceB(request())).status,
  429
 )

 assert.equal(counters.get('Bearer user.a'),12)

 assert.equal(
  (await instanceB(
   request('Hola','Bearer user.b')
  )).status,
  200
 )

 assert.equal(counters.get('Bearer user.b'),1)
})

test('quota verification failures fail closed',async()=>{
 const failures=[
  ()=>new Response(null,{status:500}),
  ()=>new Response(null,{status:403}),
  ()=>Response.json(null),
  ()=>Response.json('true'),
  ()=>Response.json({allowed:true}),
  ()=>new Response('invalid json'),
  ()=>{throw Error('Network failure')}
 ]

 for(const failure of failures){
  const calls=[]

  const handle=createHandler(async url=>{
   calls.push(url)

   if(url===authUrl){
    return Response.json({id:userA})
   }

   assert.equal(url,quotaUrl)

   return failure()
  })

  const response=await handle(
   request('Cuanto gaste este mes')
  )

  assert.equal(response.status,503)

  assert.deepEqual(
   calls,
   [authUrl,quotaUrl]
  )
 }
})

test('unauthenticated requests cannot consume distributed quota',async()=>{
 const calls=[]

 const handle=createHandler(async url=>{
  calls.push(url)

  assert.equal(url,authUrl)

  return new Response(null,{status:401})
 })

 assert.equal(
  (await handle(request('Hola',''))).status,
  401
 )

 assert.equal(
  (await handle(
   request('Hola','Bearer invalid.token')
  )).status,
  401
 )

 assert.deepEqual(calls,[authUrl])
})

test('exhausted quota prevents financial queries and Gemini calls',async()=>{
 const calls=[]

 const handle=createPipoCloud({
  supabaseUrl:db,
  anonKey:'sb_publishable_glacio_test_only',
  geminiPreview:true,
  geminiKey:'fake-gemini-key',

  fetchImpl:async url=>{
   calls.push(url)

   if(url===authUrl){
    return Response.json({id:userA})
   }

   if(url===quotaUrl){
    return Response.json(false)
   }

   throw Error('Unexpected downstream request')
  }
 })

 for(const question of [
  'Cuanto gaste este mes',
  'Probar Gemini'
 ]){
  const response=await handle(request(question))

  assert.equal(response.status,429)
 }

 assert.deepEqual(calls,[
  authUrl,quotaUrl,
  authUrl,quotaUrl
 ])
})