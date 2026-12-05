// In-memory, owner-scoped refresh sharing. No storage or cross-account cache.
export function createOwnerRefreshPool({load,watch,initial}){
 const entries=new Map()
 function publish(entry,state){
  if(entries.get(entry.owner)!==entry)return
  entry.state=state
  for(const listener of entry.listeners)listener(state)
 }
 function refresh(entry,invalidate=false){
  if(entries.get(entry.owner)!==entry)return Promise.resolve()
  if(entry.pending){if(invalidate)entry.dirty=true;return entry.pending}
  entry.pending=(async()=>{
   do{
    entry.dirty=false
    try{
     const result=await load(entry.owner)
     if(!entry.dirty)publish(entry,{...result,loading:false,error:''})
    }catch(e){if(!entry.dirty)publish(entry,{...entry.state,loading:false,error:e?.message||'No se pudieron cargar los avisos.'})}
   }while(entry.dirty&&entries.get(entry.owner)===entry)
  })().finally(()=>{entry.pending=null})
  return entry.pending
 }
 return {
  subscribe(owner,listener){
   if(!owner)return ()=>{}
   let entry=entries.get(owner)
   const fresh=!entry
   if(fresh){entry={owner,state:initial(),listeners:new Set(),pending:null,dirty:false,stop:null};entries.set(owner,entry)}
   entry.listeners.add(listener);listener(entry.state)
   if(fresh){entry.stop=watch((invalidate=false)=>refresh(entry,invalidate));void refresh(entry)}
   return ()=>{
    entry.listeners.delete(listener)
    if(!entry.listeners.size&&entries.get(owner)===entry){entries.delete(owner);entry.stop?.()}
   }
  },
  refresh(owner,invalidate=false){const entry=entries.get(owner);return entry?refresh(entry,invalidate):Promise.resolve()}
 }
}
// Only periodic/foreground signals are suppressed while hidden; explicit writes
// are refreshed on resume if hidden. Cleanup removes every listener and timer.
export function watchVisibleRefresh(refresh,{win=window,doc=document,interval=30000}={}){
 const foreground=()=>{if(!doc.hidden)void refresh()}
 const changed=()=>{if(!doc.hidden)void refresh(true)}
 const resumed=()=>{if(!doc.hidden)void refresh(true)}
 const timer=win.setInterval(foreground,interval)
 win.addEventListener('mf-avisos',changed)
 win.addEventListener('focus',foreground)
 win.addEventListener('online',foreground)
 doc.addEventListener('visibilitychange',resumed)
 return ()=>{win.clearInterval(timer);win.removeEventListener('mf-avisos',changed);win.removeEventListener('focus',foreground);win.removeEventListener('online',foreground);doc.removeEventListener('visibilitychange',resumed)}
}
