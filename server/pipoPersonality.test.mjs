import test from 'node:test'
import assert from 'node:assert/strict'
import {greetingFor,currentDisplayName} from '../src/lib/pipoGreeting.mjs'
import {readFileSync} from 'node:fs'
import {createPipoCloud} from './pipoCloud.mjs'
const id='12345678-1234-1234-1234-123456789abc'
const req=()=>new Request('https://glacio.example/api/pipo/chat',{method:'POST',headers:{Authorization:'Bearer fake.token','Content-Type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:'Hola PIPO'}],displayName:'Other',userId:'other'})})
const text=async r=>JSON.parse((await r.text()).split('\n')[0])
test('shared greeting uses original identity and safe first name, does not swallow financial requests',()=>{assert.equal(greetingFor('Hola PIPO','Sebas G.'),'¡Hola, Sebas! ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?');assert.equal(greetingFor('Hola PIPO',''),'¡Hola! ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?');assert.equal(greetingFor('Hola, gasté 12 soles','Sebas'),null)})
test('cloud greeting uses current authenticated name, never legacy profile, request name or Gemini',async()=>{
 let metadata={display_name:'Lucía',full_name:'Nombre antiguo'};let calls=0
 const h=createPipoCloud({supabaseUrl:'https://db.example',anonKey:'sb_publishable_glacio_test_only',geminiKey:'fake',geminiPreview:true,fetchImpl:async(url,opts)=>{calls++;if(url==='https://db.example/rest/v1/rpc/pipo_consultar_cuota_v5')return Response.json(true);assert.equal(url,'https://db.example/auth/v1/user');assert.equal(opts.headers.Authorization,'Bearer fake.token');return Response.json({id,user_metadata:metadata})}})
 for(const name of ['Lucía','Mateo','Ana María','Daniel']){metadata={...metadata,display_name:name};const result=await text(await h(req()));assert.equal(result.text,`¡Hola, ${name.split(' ')[0]}! ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?`);assert.equal(result.wave,true)}
 assert.equal(calls,8)
})
test('authenticated metadata fallback is consistent, no stale name and no name from request',async()=>{
 let metadata={display_name:'   ',full_name:'Perfil'}
 const h=createPipoCloud({supabaseUrl:'https://db.example',anonKey:'sb_publishable_glacio_test_only',fetchImpl:async(url)=>{if(url==='https://db.example/rest/v1/rpc/pipo_consultar_cuota_v5')return Response.json(true);assert.equal(url,'https://db.example/auth/v1/user');return Response.json({id,user_metadata:metadata})}})
 assert.equal((await text(await h(req()))).text,'¡Hola, Perfil! ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?')
 metadata={};assert.equal((await text(await h(req()))).text,'¡Hola! ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?')
})
test('web and native greeting read the current Auth profile, same source as home and settings',()=>{
 const panel=readFileSync(new URL('../src/components/PipoPanel.jsx',import.meta.url),'utf8');assert.match(panel,/supabase\.auth\.getUser\(\)/);assert.match(panel,/currentDisplayName\(data\.user\)/);assert.doesNotMatch(panel,/from\('profiles'\)/)
 for(const path of ['Inicio','Ajustes'])assert.match(readFileSync(new URL(`../src/pages/${path}.jsx`,import.meta.url),'utf8'),/currentDisplayName\(user\)/)
 assert.equal(currentDisplayName({user_metadata:{display_name:'  Ana  ',full_name:'Antiguo'}}),'Ana');assert.equal(currentDisplayName({user_metadata:{display_name:5,full_name:'Luis'}}),'Luis')
})
