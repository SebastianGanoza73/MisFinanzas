import {useSyncExternalStore} from 'react'
const query='(prefers-reduced-motion: reduce)'
function snapshot(){return typeof document!=='undefined'&&!document.hidden&&!(window.matchMedia?.(query)?.matches)}
function subscribe(notify){
 const media=window.matchMedia?.(query)
 document.addEventListener('visibilitychange',notify)
 if(media?.addEventListener)media.addEventListener('change',notify)
 else media?.addListener?.(notify)
 return ()=>{document.removeEventListener('visibilitychange',notify);if(media?.removeEventListener)media.removeEventListener('change',notify);else media?.removeListener?.(notify)}
}
export function useVisibleMotion(){return useSyncExternalStore(subscribe,snapshot,()=>false)}
