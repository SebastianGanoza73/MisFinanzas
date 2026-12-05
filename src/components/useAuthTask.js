import {useRef,useState} from 'react'
import {authError} from '../lib/authFlow.mjs'
export function useAuthTask(){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const inFlight=useRef(false)
 const run=async(task,mode='general')=>{
  if(inFlight.current)return
  inFlight.current=true;setBusy(true);setError('');setNotice('')
  try{await task()}catch(e){setError(authError(e,mode))}finally{inFlight.current=false;setBusy(false)}
 }
 return {busy,error,setError,notice,setNotice,run}
}
