// Only a build-time, HTTPS endpoint is accepted. No token goes to arbitrary user input.
export const PIPO_CLOUD_BUILD='glacio-pipo-cloud-4.10.6.2.1'
export function pipoEndpoint({native=false,configured}={}) {
 if(!native)return '/api/pipo/chat'
 if(typeof configured!=='string'||!configured.trim())return null
 try {
  const url=new URL(configured.trim())
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.hostname==='localhost'||!['/','/api/pipo/chat'].includes(url.pathname))return null
  return url.origin+'/api/pipo/chat'
 }catch{return null}
}
