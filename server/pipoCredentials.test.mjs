import test from 'node:test'
import assert from 'node:assert/strict'
import {createPipoCloud} from './pipoCloud.mjs'

const db='https://db.example'
const host='https://glacio.example'
const id='12345678-1234-1234-1234-123456789abc'

const publicKey='sb_publishable_glacio_test_only'

const encode=value=>
 Buffer.from(JSON.stringify(value)).toString('base64url')

// Synthetic JWTs with non-cryptographic test signatures.
function legacyKey(role,algorithm='HS256'){
 return [
  encode({alg:algorithm,typ:'JWT'}),
  encode({role}),
  Buffer.alloc(32,1).toString('base64url')
 ].join('.')
}

function request(){
 return new Request(host+'/api/pipo/chat',{
  method:'POST',
  headers:{
   Authorization:'Bearer test.token',
   'Content-Type':'application/json'
  },
  body:JSON.stringify({
   messages:[{role:'user',content:'Hola'}]
  })
 })
}

function setup(key){
 const calls=[]

 const handle=createPipoCloud({
  supabaseUrl:db,
  anonKey:key,

  fetchImpl:async(url,options)=>{
   calls.push(url)

   assert.equal(options.headers.apikey,key)

   assert.equal(
    options.headers.Authorization,
    'Bearer test.token'
   )

   if(url===db+'/auth/v1/user'){
    return Response.json({id})
   }

   if(url===db+'/rest/v1/rpc/pipo_consultar_cuota_v5'){
    return Response.json(true)
   }

   throw Error('Unexpected request')
  }
 })

 return {handle,calls}
}

test('modern publishable key is accepted',async()=>{
 const {handle,calls}=setup(publicKey)

 assert.equal(
  (await handle(request())).status,
  200
 )

 assert.equal(calls.length,2)
})

test('legacy anon key remains compatible',async()=>{
 const {handle,calls}=setup(legacyKey('anon'))

 assert.equal(
  (await handle(request())).status,
  200
 )

 assert.equal(calls.length,2)
})

test('private Supabase credentials are rejected before network access',async()=>{
 for(const key of [
  'sb_secret_glacio_test_only',
  legacyKey('service_role'),
  legacyKey('postgres'),
  legacyKey('authenticated')
 ]){
  const {handle,calls}=setup(key)

  const response=await handle(request())

  assert.equal(response.status,503)
  assert.equal(calls.length,0)
  assert.equal((await response.text()).includes(key),false)
 }
})

test('empty and unknown credential formats fail closed',async()=>{
 for(const key of [
  undefined,
  null,
  '',
  'fake',
  'anon',
  'arbitrary-token',
  'sb_publishable_',
  'sb_publishable_invalid key',
  ' sb_publishable_glacio_test_only',
  'sb_publishable_'+'a'.repeat(513),
  'a'.repeat(8193)
 ]){
  const {handle,calls}=setup(key)

  assert.equal(
   (await handle(request())).status,
   503
  )

  assert.equal(calls.length,0)
 }
})

test('malformed legacy JWT credentials are rejected',async()=>{
 for(const key of [
  'abc.def.ghi',
  legacyKey('anon','none'),
  legacyKey('anon','RS256'),
  legacyKey('unknown'),
  legacyKey(null),
  legacyKey('anon')+'.extra',
  legacyKey('anon').split('.').slice(0,2).join('.'),
  encode({alg:'HS256'})+'.'+encode({role:'anon'})+'.a'
 ]){
  const {handle,calls}=setup(key)

  assert.equal(
   (await handle(request())).status,
   503
  )

  assert.equal(calls.length,0)
 }
})