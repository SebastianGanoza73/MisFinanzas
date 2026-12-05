import {registerPlugin} from '@capacitor/core'
import {nativeAndroid} from './nativeSession'
import {NATIVE_AUTH_RETURN,parseNativeReturn,validAuthorizeUrl} from './authFlow.mjs'
const NativeAuth=registerPlugin('NativeAuth')
export async function googleSignIn(client){
 if(!nativeAndroid)return client.auth.signInWithOAuth({provider:'google'})
 const result=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:NATIVE_AUTH_RETURN,skipBrowserRedirect:true}})
 if(result.error)return result
 const url=result.data?.url
 if(!validAuthorizeUrl(url,import.meta.env.VITE_SUPABASE_URL))throw new Error('Invalid OAuth URL')
 await NativeAuth.openBrowser({url})
 return result
}
// One exchange at a time. The raw URL/code is never persisted or logged here.
let running=false,lastUrl=null,rerun=false
export function watchNativeAuth(client,onSuccess,onError){
 if(!nativeAndroid)return ()=>{}
 let active=true,handle
 const consume=async()=>{
  if(!active)return
  if(running){rerun=true;return}
  running=true
  try{
   const {url}=await NativeAuth.takeCallback()
   if(!url||url===lastUrl)return
   lastUrl=url
   const parsed=parseNativeReturn(url)
   if(!parsed||parsed.error)throw new Error('Invalid OAuth return')
   const {data,error}=await client.auth.exchangeCodeForSession(parsed.code,...(parsed.flowId?[{flowId:parsed.flowId}]:[]))
   if(error||!data?.session)throw error||new Error('No OAuth session')
   if(active)onSuccess()
  }catch{if(active)onError()}
  finally{running=false;if(rerun){rerun=false;if(active)void consume()}}
 }
 NativeAuth.addListener('authCallback',consume).then(h=>{if(active){handle=h;void consume()}else h.remove()}).catch(()=>{if(active)onError()})
 const resume=()=>{if(!document.hidden)void consume()}
 document.addEventListener('visibilitychange',resume)
 return ()=>{active=false;handle?.remove();document.removeEventListener('visibilitychange',resume)}
}
