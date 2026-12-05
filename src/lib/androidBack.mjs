// Shared policy: never navigate into unknown or authentication history.
export const ANDROID_BACK_EVENT = 'glacio:android-back'
const auth = new Set(['/login','/register','/crear-password','/forgot-password','/reset-password'])
const parents = {'/radar-financiero':'/','/pipo':'/','/exportar':'/ajustes','/resumen-semanal':'/mi-dinero','/balance-mensual':'/mi-dinero'}
export function rememberRoute(history,index,path,kind){
 if(!Number.isInteger(index)||index<0){history.clear();return}
 if(kind==='PUSH')for(const key of history.keys())if(key>=index)history.delete(key)
 history.set(index,path)
 // Limit memory without guessing what was in earlier history.
 for(const key of history.keys())if(Math.abs(key-index)>100)history.delete(key)
}
export function backDestination(path,index,history,authenticated){
 if(path==='/'||path==='/login')return {kind:'exit'}
 if(auth.has(path))return {kind:'route',to:'/login'}
 if(!authenticated)return {kind:'route',to:'/login'}
 if(Number.isInteger(index)){
  for(let prev=index-1;prev>=0&&history.has(prev);prev--){
   const previous=history.get(prev)
   if(auth.has(previous))break
   if(previous!==path)return {kind:'history',delta:prev-index}
  }
 }
 return {kind:'route',to:parents[path]||'/'}
}
export function bindAndroidBack(target,handle){
 const listener=e=>{if(!e.cancelable||e.defaultPrevented)return;try{if(handle())e.preventDefault()}catch{e.preventDefault()}}
 target.addEventListener(ANDROID_BACK_EVENT,listener)
 return ()=>target.removeEventListener(ANDROID_BACK_EVENT,listener)
}

// Explicit acknowledgement for the native Activity. Never infer exit from silence.
export function dispatchAndroidBack(target){
 if(target.__glacioGlobalBackReady!==true)return 'not-ready'
 return target.dispatchEvent(new Event(ANDROID_BACK_EVENT,{cancelable:true}))?'exit':'handled'
}

// Installed before React renders, on every platform. Native is the only caller.
export const BACK_BUILD = 'glacio-back-4.10.5'
export function installBackBridge(target){
 target.__glacioBackBuild=BACK_BUILD
 target.__glacioDispatchBackV2=()=>{
  const handler=target.__glacioBackHandler
  if(typeof handler!=='function')return 'not-ready'
  try{return handler()===false?'exit':'handled'}catch{return 'error'}
 }
}
export function registerBackHandler(target,handler){
 target.__glacioBackHandler=handler
 return ()=>{if(target.__glacioBackHandler===handler)delete target.__glacioBackHandler}
}
