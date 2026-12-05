import {greetingFor,cleanPipoText} from './pipoGateway.mjs'
import {currentDisplayName} from '../src/lib/pipoGreeting.mjs'
import {resolveFinanceQuery,financialAnswer,capabilitiesAnswer} from './pipoFinance.mjs'
import {createGeminiDemo,isGeminiDemo,GeminiQuotaError} from './pipoGemini.mjs'
import {unsupportedAction} from './pipoIntent.mjs'
import {conversationalReply,clarificationReply} from './pipoConversation.mjs'
import {PIPO_CLOUD_BUILD} from '../src/lib/pipoCloud.mjs'

function isPublicSupabaseKey(key){
 if(typeof key!=='string'||key.length>8192)return false

 // Modern public API key.
 if(/^sb_publishable_[A-Za-z0-9_-]{1,512}$/.test(key)){
  return true
 }

 // Reject private or unrecognized key formats.
 if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)){
  return false
 }

 try{
  const [headerPart,payloadPart,signaturePart]=key.split('.')

  const decode=part=>{
   const bytes=Buffer.from(part,'base64url')

   if(bytes.toString('base64url')!==part){
    throw Error('Invalid encoding')
   }

   return bytes
  }

  const header=JSON.parse(
   decode(headerPart).toString('utf8')
  )

  const payload=JSON.parse(
   decode(payloadPart).toString('utf8')
  )

  const signature=decode(signaturePart)

  // Legacy Supabase API keys are HS256 JWTs.
  return header?.alg==='HS256'
   && payload?.role==='anon'
   && signature.length===32

 }catch{
  return false
 }
}

const maxBody=24000
const validMessages=messages=>Array.isArray(messages)&&messages.length>=1&&messages.length<=9&&messages.at(-1)?.role==='user'&&messages.every((m,i)=>m&&m.role===(i%2===0?'user':'assistant')&&typeof m.content==='string'&&m.content.trim()&&m.content.length<=2000)&&messages.reduce((n,m)=>n+m.content.length,0)<=6000
async function readBody(request,signal){
 if(!request.body)throw Error('body')

 const reader=request.body.getReader()
 let length=0
 const chunks=[]

 const cancel=()=>{
  void reader.cancel().catch(()=>{})
 }

 signal.addEventListener('abort',cancel,{once:true})

 try{
  if(signal.aborted){
   cancel()
   throw Error('timeout')
  }

  while(true){
   const {done,value}=await reader.read()

   if(signal.aborted)throw Error('timeout')
   if(done)break

   length+=value.byteLength

   if(length>maxBody){
    cancel()
    throw Error('size')
   }

   chunks.push(Buffer.from(value))
  }

  return JSON.parse(
   Buffer.concat(chunks).toString('utf8')
  )
 }finally{
  signal.removeEventListener('abort',cancel)
  reader.releaseLock()
 }
}
// Best-effort limit for a warm instance; not a distributed quota.
export function createPipoCloud({supabaseUrl,anonKey,allowedOrigins=[],fetchImpl=fetch,clock=Date.now,geminiKey,geminiPreview=false,geminiModel,requestTimeoutMs=15000}={}){
 const origins=new Set(['https://localhost',...allowedOrigins])
 const limits=new Map()
 const demo=createGeminiDemo({apiKey:geminiKey,preview:geminiPreview,model:geminiModel,fetchImpl,clock})
 let database=null
 try{const u=new URL(supabaseUrl);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/')database=u.origin}catch{}
 // Accept only recognized public Supabase API key formats.
 const publicKey=isPublicSupabaseKey(anonKey)
 function take(id){const now=clock();for(const [key,v] of limits)if(v.until<=now)limits.delete(key);const v=limits.get(id);if(v){if(v.count>=12)return false;v.count++;return true}if(limits.size>=2000)return false;limits.set(id,{count:1,until:now+60000});return true}
 return async function handler(request){
  const origin=request.headers.get('origin'),same=new URL(request.url).origin
  const allowed=origin!==null&&(origins.has(origin)||origin===same)
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Glacio-Pipo-Build':PIPO_CLOUD_BUILD,'Vary':'Origin',...(allowed?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'}:{})}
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
  const ctrl=new AbortController()
  const timeout=setTimeout(()=>ctrl.abort(),requestTimeoutMs)

  const safeFetch=(url,options)=>fetchImpl(url,{
   ...options,
   redirect:'error',
   cache:'no-store',
   signal:ctrl.signal
  })

  try{
   let body

   try{
    body=await readBody(request,ctrl.signal)
   }catch(e){
    if(ctrl.signal.aborted){
     return fail(408,'La solicitud tardó demasiado. Inténtalo nuevamente.')
    }

    return fail(
     e.message==='size'?413:400,
     'Solicitud inválida o demasiado larga.'
    )
   }

   if(!validMessages(body?.messages)){
    return fail(400,'Conversación inválida o demasiado larga.')
   }

   if(ctrl.signal.aborted){
    return fail(408,'La solicitud tardó demasiado. Inténtalo nuevamente.')
   }

   const auth=await safeFetch(database+'/auth/v1/user',{headers:{apikey:anonKey,Authorization:authorization}})
   if(!auth.ok)return fail(auth.status===401||auth.status===403?401:503,'No pude validar tu sesión. Inténtalo de nuevo.')
   const user=await auth.json();if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user?.id||''))return fail(401,'Sesión no válida.')
   if(!take(user.id))return fail(429,'Demasiadas consultas. Inténtalo en un minuto.')

   // Shared quota across all PIPO Cloud instances.
   // Never trust a user ID supplied by the client.
   const quotaResponse=await safeFetch(
    database+'/rest/v1/rpc/pipo_consultar_cuota_v5',
    {
     method:'POST',
     headers:{
      apikey:anonKey,
      Authorization:authorization,
      'Content-Type':'application/json',
      Accept:'application/json'
     },
     body:'{}'
    }
   )

   if(!quotaResponse.ok){
    return fail(503,'No pude verificar tu cuota de consultas. Inténtalo nuevamente.')
   }

   const quota=await quotaResponse.json()

   if(quota===false){
    return fail(429,'Demasiadas consultas. Inténtalo en un minuto.')
   }

   if(quota!==true){
    return fail(503,'No pude verificar tu cuota de consultas. Inténtalo nuevamente.')
   }
   const messages=body.messages,question=messages.at(-1).content
   if(isGeminiDemo(question)){
    try{
     const text=await demo({
      signal:ctrl.signal,

      reserve:async()=>{
       const response=await safeFetch(
        database+'/rest/v1/rpc/pipo_consultar_cuota_gemini_v5',
        {
         method:'POST',

         headers:{
          apikey:anonKey,
          Authorization:authorization,
          'Content-Type':'application/json',
          Accept:'application/json'
         },

         body:'{}'
        }
       )

       if(!response.ok){
        throw Error('Gemini quota unavailable')
       }

       return await response.json()
      }
     })

     return success(text)

    }catch(error){
     if(error instanceof GeminiQuotaError){
      return fail(error.status,error.message)
     }

     throw error
    }
   }
   const greeting=greetingFor(question,currentDisplayName(user));if(greeting)return success(greeting,{wave:true})
   const capabilities=capabilitiesAnswer(question);if(capabilities)return success(capabilities)
   if(unsupportedAction(question))return success('No he guardado ningún cambio. Indícame el movimiento o registro que quieres preparar y sus datos. No realizo operaciones bancarias.')
   const query=resolveFinanceQuery(messages)
   if(query){const text=await financialAnswer({...query,userId:user.id,supabaseUrl:database,anonKey,authorization,fetchImpl:safeFetch,signal:ctrl.signal});return success(text,{structured:true})}
   return success(conversationalReply(question)||clarificationReply(question))
  }catch{return fail(503,'No pude completar la consulta. Comprueba la conexión e inténtalo de nuevo.')}finally{clearTimeout(timeout)}
 }
}
