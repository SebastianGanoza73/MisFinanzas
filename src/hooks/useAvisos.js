import {useEffect,useState,useCallback} from 'react'
import {supabase} from '../lib/supabase'
import {useAuth} from '../context/AuthContext'
import {createOwnerRefreshPool,watchVisibleRefresh} from '../lib/ownerRefreshPool.mjs'
export const avisosActualizados=()=>window.dispatchEvent(new Event('mf-avisos'))
export function useAvisos(){
 const {user}=useAuth(); const uid=user?.id
 const [estado,setEstado]=useState({uid:null,lista:[],total:0,error:'',loading:true})
 const cargar=useCallback(async()=>{
  if(!uid)return
  try{
   const [rows,history,count]=await Promise.all([supabase.from('movimientos_pendientes').select('*').eq('user_id',uid).eq('estado','pendiente').order('created_at',{ascending:false}).limit(100),supabase.from('movimientos_pendientes').select('*').eq('user_id',uid).neq('estado','pendiente').order('created_at',{ascending:false}).limit(100),supabase.from('movimientos_pendientes').select('id',{count:'exact',head:true}).eq('user_id',uid).eq('estado','pendiente')])
   if(rows.error||history.error||count.error)throw rows.error||history.error||count.error
   setEstado({uid,lista:[...(rows.data||[]),...(history.data||[])],total:count.count||0,error:'',loading:false})
  }catch(e){setEstado(s=>({...s,uid,lista:s.uid===uid?s.lista:[],total:s.uid===uid?s.total:0,error:e.message,loading:false}))}
 },[uid])
 useEffect(()=>{cargar();const timer=setInterval(cargar,30000);window.addEventListener('mf-avisos',cargar);window.addEventListener('focus',cargar);return()=>{clearInterval(timer);window.removeEventListener('mf-avisos',cargar);window.removeEventListener('focus',cargar)}},[cargar])
 return {...(estado.uid===uid?estado:{lista:[],total:0,error:'',loading:!!uid}),cargar}
}

// The bell and Lite only need a count, not up to 200 financial records.
const emptyTotal=()=>({total:0,error:'',loading:true})
const totalPool=createOwnerRefreshPool({
 initial:emptyTotal,
 watch:refresh=>watchVisibleRefresh(refresh),
 load:async owner=>{
  const {count,error}=await supabase.from('movimientos_pendientes').select('id',{count:'exact',head:true}).eq('user_id',owner).eq('estado','pendiente')
  if(error)throw error
  return {total:count||0}
 }
})
export function useAvisoTotal(){
 const {user}=useAuth(),uid=user?.id
 const [state,setState]=useState({uid:null,...emptyTotal()})
 useEffect(()=>{
  if(!uid)return
  let active=true
  const stop=totalPool.subscribe(uid,next=>{if(active)setState({uid,...next})})
  return ()=>{active=false;stop()}
 },[uid])
 const cargar=useCallback(()=>totalPool.refresh(uid,true),[uid])
 return {...(state.uid===uid?state:{...emptyTotal(),loading:!!uid}),cargar}
}
