// Only a build-time, HTTPS endpoint is accepted. No token goes to arbitrary user input.
export const GLACIO_PRODUCTION_URL='https://glacioapp.vercel.app'
export const PIPO_CLOUD_BUILD='glacio-pipo-cloud-4.10.6.3'
export function pipoEndpoint({native=false,configured}={}) {
 if(!native)return '/api/pipo/chat'
 if(typeof configured!=='string'||!configured.trim())return null
 try {
  const url=new URL(configured.trim())
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.hostname==='localhost'||!['/','/api/pipo/chat'].includes(url.pathname))return null
  return url.origin+'/api/pipo/chat'
 }catch{return null}
}

// Cloud financial queries only need previous user questions.
// Preserve the alternating message protocol without resending
// financial answers, receipts or other assistant-generated data.
export function preparePipoCloudMessages(messages){
 return messages.map(message=>({
  role:message.role,
  content:message.role==='assistant'
   ?'[Respuesta anterior omitida]'
   :message.content
 }))
}

export async function requestPipo(endpoint,options,fetchImpl=fetch){
 let response
 try{response=await fetchImpl(endpoint,{...options,redirect:'error',cache:'no-store'})}
 catch(error){if(options.signal?.aborted)throw error;throw Error('No pude conectar con el servidor de PIPO. Comprueba Internet y el acceso al despliegue de Glacio.')}
 if(!response.ok){
  const data=await response.json().catch(()=>({}))
  if(typeof data?.error==='string'&&data.error.length<=240)throw Error(data.error)
  throw Error('El servidor de PIPO no respondió correctamente. Comprueba la configuración del despliegue.')
 }
 if(!response.body||!response.headers.get('content-type')?.includes('application/x-ndjson'))throw Error('El servidor de PIPO no devolvió una respuesta compatible. Comprueba su despliegue.')
 return response
}
