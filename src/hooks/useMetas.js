import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
export function useMetas({ incluirArchivadas = false } = {}) {
 const { user } = useAuth(); const uid=user?.id
 const [metas,setMetas]=useState([]), [loading,setLoading]=useState(true), [error,setError]=useState(null)
 const refetch=useCallback(async()=>{
  if(!uid){setMetas([]);setLoading(false);return {error:null}}
  const [m,p]=await Promise.all([supabase.from('metas_ahorro').select('*').eq('user_id',uid).order('created_at'),supabase.from('metas_progreso_v2').select('*').eq('user_id',uid)])
  const error=m.error||p.error;setError(error);setLoading(false)
  if(error)return {error}
  const map=new Map(p.data.map(x=>[x.id,x]))
  setMetas(m.data.filter(x=>incluirArchivadas||!x.archivada).map(x=>{const a=map.get(x.id);const actual=Number(a?.mes_actual||0), anterior=Number(a?.mes_anterior||0);return {...x,monto_actual:Number(a?.reservado||0),aporteEsteMes:actual,aporteMesAnterior:anterior,tendencia:actual>anterior?'up':actual<anterior?'down':'flat'}}));return {error:null}
 },[uid,incluirArchivadas])
 useEffect(()=>{setLoading(true);setMetas([]);refetch()},[refetch])
 async function mutate(q){const r=await q;if(!r.error)await refetch();return r}
 const addMeta=meta=>mutate(supabase.from('metas_ahorro').insert({...meta,user_id:uid}))
 const updateMeta=(id,cambios)=>mutate(supabase.from('metas_ahorro').update(cambios).eq('id',id).eq('user_id',uid).select('id').single())
 const deleteMeta=id=>updateMeta(id,{archivada:true})
 async function eliminarMetaVacia(id){
  if(!uid)return {error:new Error('Inicia sesión.')};
  const meta=metas.find(m=>m.id===id);if(!meta||Number(meta.monto_actual)!==0)return {error:new Error('Retira el ahorro o archiva la meta para conservar su historial.')};
  const h=await supabase.from('aportes_metas').select('id').eq('user_id',uid).eq('meta_id',id).limit(1);
  if(h.error)return h;if(h.data.length)return {error:new Error('Esta meta tiene historial de aportes. Archívala para conservarlo.')};
  return mutate(supabase.from('metas_ahorro').delete().eq('id',id).eq('user_id',uid).select('id').single());
 }
 const registrarAporte=(id,monto,nota,fecha,operacion)=>mutate(supabase.rpc('registrar_aporte_meta',{p_meta:id,p_monto:monto,p_nota:nota,p_fecha:fecha,p_id:operacion}))
 return {metas,loading,error,addMeta,updateMeta,deleteMeta,eliminarMetaVacia,registrarAporte,refetch}
}
