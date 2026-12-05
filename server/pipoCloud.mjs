import {greetingFor,cleanPipoText} from './pipoGateway.mjs'
import {resolveFinanceQuery,financialAnswer,capabilitiesAnswer} from './pipoFinance.mjs'
import {createGeminiDemo,isGeminiDemo} from './pipoGemini.mjs'
import {unsupportedAction} from './pipoIntent.mjs'

const maxBody=24000
const validMessages=messages=>Array.isArray(messages)&&messages.length>=1&&messages.length<=9&&messages.at(-1)?.role==='user'&&messages.every((m,i)=>m&&m.role===(i%2===0?'user':'assistant')&&typeof m.content==='string'&&m.content.trim()&&m.content.length<=2000)&&messages.reduce((n,m)=>n+m.content.length,0)<=6000
async function readBody(request){
 if(!request.body)throw Error('body')
 const reader=request.body.getReader();let length=0;const chunks=[]
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>maxBody){void reader.cancel();throw Error('size')}chunks.push(Buffer.from(value))}}finally{reader.releaseLock()}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
// Best-effort limit for a warm instance; not a distributed quota.
export function createPipoCloud({supabaseUrl,anonKey,allowedOrigins=[],fetchImpl=fetch,clock=Date.now,geminiKey,geminiPreview=false,geminiModel}={}){
 const origins=new Set(['https://localhost',...allowedOrigins])
 const limits=new Map()
 const demo=createGeminiDemo({apiKey:geminiKey,preview:geminiPreview,model:geminiModel,fetchImpl,clock})
 let database=null
 try{const u=new URL(supabaseUrl);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/')database=u.origin}catch{}
 // Reject known privileged key formats and legacy service_role JWTs.
 let publicKey=typeof anonKey==='string'&&anonKey.length>0&&!anonKey.startsWith('sb_secret_')
 if(publicKey&&anonKey.split('.').length===3){try{publicKey=JSON.parse(Buffer.from(anonKey.split('.')[1],'base64url').toString()).role==='anon'}catch{publicKey=false}}
 function take(id){const now=clock();for(const [key,v] of limits)if(v.until<=now)limits.delete(key);const v=limits.get(id);if(v){if(v.count>=12)return false;v.count++;return true}if(limits.size>=2000)return false;limits.set(id,{count:1,until:now+60000});return true}
 return async function handler(request){
  const origin=request.headers.get('origin'),same=new URL(request.url).origin
  const allowed=origin!==null&&(origins.has(origin)||origin===same)
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin',...(allowed?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'}:{})}
  const fail=(status,error)=>Response.json({error},{status,headers})
  const success=(text,extra={})=>new Response(JSON.stringify({text:cleanPipoText(text).slice(0,11000),...extra})+'\n'+JSON.stringify({done:true})+'\n',{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8'}})
  if(origin&&!allowed)return fail(403,'Origen no permitido.')
  if(request.method==='OPTIONS')return allowed?new Response(null,{status:204,headers}):fail(403,'Origen no permitido.')
  if(request.method!=='POST')return fail(405,'PIPO Cloud · Usa POST autenticado.')
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return fail(415,'Solicitud no admitida.')
  const authorization=request.headers.get('authorization')||''
  if(!/^Bearer [A-Za-z0-9._-]{1,8192}$/.test(authorization))return fail(401,'Inicia sesión para usar PIPO.')
  if(!database||!publicKey)return fail(503,'PIPO Cloud aún no está configurado.')
  const length=Number(request.headers.get('content-length')||0);if(length>maxBody)return fail(413,'Mensaje demasiado largo.')
  let body;try{body=await readBody(request)}catch(e){return fail(e.message==='size'?413:400,'Solicitud inválida o demasiado larga.')}
  if(!validMessages(body?.messages))return fail(400,'Conversación inválida o demasiado larga.')
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),15000)
  const safeFetch=(url,options)=>fetchImpl(url,{...options,redirect:'error',cache:'no-store',signal:ctrl.signal})
  try{
   const auth=await safeFetch(database+'/auth/v1/user',{headers:{apikey:anonKey,Authorization:authorization}})
   if(!auth.ok)return fail(auth.status===401||auth.status===403?401:503,'No pude validar tu sesión. Inténtalo de nuevo.')
   const user=await auth.json();if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user?.id||''))return fail(401,'Sesión no válida.')
   if(!take(user.id))return fail(429,'Demasiadas consultas. Inténtalo en un minuto.')
   const messages=body.messages,question=messages.at(-1).content
   if(isGeminiDemo(question))return success(await demo())
   if(greetingFor(question,'')){
    let name=user.user_metadata?.full_name||''
    try{
     const profileUrl=new URL(database+'/rest/v1/profiles');profileUrl.searchParams.set('select','display_name');profileUrl.searchParams.set('user_id','eq.'+user.id);profileUrl.searchParams.set('limit','1')
     const profileResponse=await safeFetch(profileUrl.toString(),{headers:{apikey:anonKey,Authorization:authorization}})
     if(profileResponse.ok){const profiles=await profileResponse.json();if(Array.isArray(profiles)&&typeof profiles[0]?.display_name==='string'&&profiles[0].display_name.trim())name=profiles[0].display_name}
    }catch{/* A greeting still works when the profile is temporarily unavailable. */}
    return success(greetingFor(question,name),{wave:true})
   }
   const capabilities=capabilitiesAnswer(question);if(capabilities)return success(capabilities)
   if(unsupportedAction(question))return success('No he guardado ningún cambio. Indícame el movimiento o registro que quieres preparar y sus datos. No realizo operaciones bancarias.')
   const query=resolveFinanceQuery(messages)
   if(query){const text=await financialAnswer({...query,userId:user.id,supabaseUrl:database,anonKey,authorization,fetchImpl:safeFetch,signal:ctrl.signal});return success(text,{structured:true})}
   return success('Por ahora estoy en modo financiero beta. Puedo revisar tus ingresos, gastos, cuentas, presupuestos y metas, y ayudarte a preparar registros. La conversación libre con IA aún no está habilitada. Escribe «Probar Gemini» para una prueba ficticia de conexión en Preview. Prueba «¿Cuánto gasté este mes?» o «Gasté 12 soles en comida con Yape».')
  }catch{return fail(503,'No pude completar la consulta. Comprueba la conexión e inténtalo de nuevo.')}finally{clearTimeout(timeout)}
 }
}
