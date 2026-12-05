import {useLayoutEffect,useRef} from 'react'
// Local views (not routes) register only while active. Highest priority first.
const handlers=new Set()
export function useAndroidBack(active,handler,priority=0){
 const current=useRef(handler)
 useLayoutEffect(()=>{current.current=handler})
 useLayoutEffect(()=>{if(!active)return;const item={priority,run:(resume)=>current.current(resume)};handlers.add(item);return()=>{handlers.delete(item)}},[active,priority])
}
export function handleLocalBack(resume){
 const items=[...handlers].reverse().sort((a,b)=>b.priority-a.priority)
 for(const item of items){if(item.run(resume)!==false)return true}
 return false
}
