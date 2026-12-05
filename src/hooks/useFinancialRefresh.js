import {useEffect,useRef} from 'react'
import {FINANCE_EVENT,shouldRefresh} from '../lib/financeRefresh.mjs'
// Coalesce related writes and focus/resume signals; never poll the database.
export function useFinancialRefresh(owner,refresh){
 const latest=useRef(refresh);latest.current=refresh
 useEffect(()=>{
  if(!owner)return
  let timer, dirty=false
  const schedule=(event)=>{
   if(!shouldRefresh(event,owner))return
   dirty=true
   if(document.hidden)return
   clearTimeout(timer)
   timer=setTimeout(()=>{if(!document.hidden&&dirty){dirty=false;void latest.current()}},180)
  }
  for(const name of [FINANCE_EVENT,'mf-avisos','focus','online'])window.addEventListener(name,schedule)
  document.addEventListener('visibilitychange',schedule)
  return()=>{clearTimeout(timer);for(const name of [FINANCE_EVENT,'mf-avisos','focus','online'])window.removeEventListener(name,schedule);document.removeEventListener('visibilitychange',schedule)}
 },[owner])
}
