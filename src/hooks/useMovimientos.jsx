import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useFinancialRefresh } from './useFinancialRefresh'
import { financialChanged } from '../lib/financeRefresh.mjs'

export function useMovimientos() {
 const { user } = useAuth(), uid=user?.id
 const [state,setState]=useState({uid:null,movimientos:[],loading:true,refreshing:false,error:null})
 const sequence=useRef(0)
 const fetchMovimientos=useCallback(async()=>{
  if(!uid)return
  const ticket=++sequence.current
  setState(s=>s.uid===uid?{...s,refreshing:true,error:null}:{uid,movimientos:[],loading:true,refreshing:true,error:null})
  try{
   const rows=[]
   for(let offset=0;;offset+=500){
    const {data,error}=await supabase.from('movimientos').select('*, categorias(nombre, icono), cuentas:cuentas!movimientos_cuenta_propietario_fk(id,nombre,entidad,moneda,color,icono)').eq('user_id',uid).order('fecha',{ascending:false}).order('created_at',{ascending:false}).order('id').range(offset,offset+499)
    if(ticket!==sequence.current)return
    if(error)throw error
    rows.push(...(data||[]));if((data||[]).length<500)break
   }
   if(ticket===sequence.current)setState({uid,movimientos:rows,loading:false,refreshing:false,error:null})
  }catch(error){if(ticket===sequence.current)setState(s=>({...s,uid,loading:false,refreshing:false,error}))}
 },[uid])
 useEffect(()=>{void fetchMovimientos();return()=>{sequence.current++}},[fetchMovimientos])
 useFinancialRefresh(uid,fetchMovimientos)
 async function mutate(query){const {error}=await query;if(!error){financialChanged(uid);await fetchMovimientos()}return {error}}
 const addMovimiento=movimiento=>mutate(supabase.from('movimientos').insert([{...movimiento,user_id:uid}]))
 const updateMovimiento=(id,cambios)=>mutate(supabase.from('movimientos').update(cambios).eq('id',id).eq('user_id',uid))
 const deleteMovimiento=id=>mutate(supabase.from('movimientos').delete().eq('id',id).eq('user_id',uid))
 return {...(state.uid===uid?state:{movimientos:[],loading:!!uid,refreshing:false,error:null}),addMovimiento,updateMovimiento,deleteMovimiento,refetch:fetchMovimientos}
}
