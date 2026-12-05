// No credentials, no cookies and no financial data. Test the exact native origin.
import {pipoEndpoint,PIPO_CLOUD_BUILD} from '../src/lib/pipoCloud.mjs'
const endpoint=pipoEndpoint({native:true,configured:process.argv[2]})
if(!endpoint){console.error('Usage: node server/checkPipoRemote.mjs https://your-domain');process.exit(1)}
const call=(method,headers,body)=>fetch(endpoint,{method,headers,body,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(15000)})
async function check(){
 const get=await call('GET');const version=get.headers.get('x-glacio-pipo-build');console.log('GET:',get.status,'Build:',version||'missing')
 if(get.status!==405||version!==PIPO_CLOUD_BUILD){console.error('Expected current Glacio API, not a Vercel login or an old deployment. Keep protection enabled until reviewed.');return false}
 const cors=await call('OPTIONS',{Origin:'https://localhost','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})
 const goodCors=cors.status===204&&cors.headers.get('access-control-allow-origin')==='https://localhost'&&/authorization/i.test(cors.headers.get('access-control-allow-headers')||'')
 console.log('Android preflight:',cors.status,goodCors?'OK':'FAIL')
 const auth=await call('POST',{Origin:'https://localhost','Content-Type':'application/json'},JSON.stringify({messages:[{role:'user',content:'Hola'}]}));console.log('POST without session:',auth.status,'expected 401')
 const deny=await call('OPTIONS',{Origin:'https://invalid.example','Access-Control-Request-Method':'POST'});console.log('Unknown origin:',deny.status,'expected 403')
 return goodCors&&auth.status===401&&deny.status===403
}
try{if(!await check())process.exitCode=1;else console.log('Remote transport checks passed. Authenticated Android and RLS tests are still required.')}catch{console.error('Could not reach the deployment. Check network and protection.');process.exitCode=1}
