import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createPipoGateway,cleanPipoText,greetingFor} from './pipoGateway.mjs'
test('gateway local: auth, invalid history, stream, no token to model',async()=>{
 let calls=0
 const mock=async(url,options)=>{
  calls++
  if(url.endsWith('/auth/v1/user'))return new Response(JSON.stringify({id:'test-user'}))
  assert.equal(url,'http://127.0.0.1:11434/api/chat')
  assert.equal(options.headers.Authorization,undefined)
  const body=JSON.parse(options.body);assert.equal(body.model,'pipo-v3');assert.equal(body.messages.at(-1).content,'Sabes nadar?' );assert.equal(body.stream,true)
  return new Response('{"message":{"content":"¡Choca "},"done":false}\n{"message":{"content":"esa aleta!🐧"},"done":false}\n{"done":true,"done_reason":"stop"}\n')
 }
 const gateway=createPipoGateway({supabaseUrl:'https://example.invalid',anonKey:'fake',fetchImpl:mock})
 const server=createServer((req,res)=>gateway(req,res,()=>{res.writeHead(404);res.end()}));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`
 const request=(body,headers={})=>fetch(origin+'/api/pipo/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer test.token',...headers},body:JSON.stringify(body)})
 try{
  const input={messages:[{role:'user',content:'Sabes nadar?'}]}
  assert.equal((await request(input,{Origin:'https://bad.invalid'})).status,403)
  assert.equal((await request(input,{Authorization:''})).status,401)
  assert.equal((await request({messages:[{role:'system',content:'bad'}]})).status,400)
  assert.equal(calls,0)
  const result=await request(input);assert.equal(result.status,200)
  const lines=(await result.text()).trim().split('\n').map(JSON.parse)
  assert.equal(lines.map(x=>x.text||'').join(''),'¡Choca esa aleta!');assert.equal(lines.at(-1).done,true);assert.equal(calls,2)
 }finally{await new Promise(resolve=>server.close(resolve))}
})

test("emoji filtering preserves finance notation",()=>{assert.equal(cleanPipoText("S/ 800 × 6 = 4,800 (40%) 🐧🇵🇪👩🏽‍💻"),"S/ 800 × 6 = 4,800 (40%) ");assert.equal(cleanPipoText("1️⃣ + 2 = 3"),"1 + 2 = 3")})

 test("greetings are scoped and personalized",()=>{assert.match(greetingFor("Hola que tal?","Sebas:3",true),/Hola, Sebas/);assert.equal(greetingFor("Hola, gasté 20 soles","Sebas",true),null);assert.equal(greetingFor("Holaa que tal?","Sebas:3"),"¡Hola, Sebas! ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?");assert.equal(greetingFor("Hola Pipo, gasté 20 soles","Sebas"),null);assert.equal(greetingFor("Hola","",false),"¡Hola! ¡Choca esa aleta! ¿En qué puedo ayudarte hoy?");})
