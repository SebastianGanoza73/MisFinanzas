import {useEffect,useState,useCallback,useRef} from 'react'
import {supabase} from '../lib/supabase'
import {cargarPresupuesto} from '../lib/presupuestos'
import {useAuth} from '../context/AuthContext'
export function usePlanificacion(periodo){
 const {user}=useAuth(),uid=user?.id
 const [data,setData]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true)
 const seq=useRef(0)
 const reload=useCallback(async()=>{const id=++seq.current;setLoading(true);setError('');if(!uid){setData(null);setLoading(false);return}try{const [p,r,b]=await Promise.all([supabase.from('planificacion_mensual').select('ingresos_previstos,ahorro_previsto').eq('user_id',uid).eq('periodo',periodo+'-01').maybeSingle(),supabase.rpc('resumen_planificacion_v1',{p_periodo:periodo+'-01'}),cargarPresupuesto(uid,periodo)]);if(p.error||r.error)throw p.error||r.error;if(id===seq.current)setData({uid,periodo,plan:p.data,real:r.data,presupuesto:b.monto})}catch(e){if(id===seq.current){setError(e.message||'No se pudieron cargar los datos');setData(null)}}finally{if(id===seq.current)setLoading(false)}},[uid,periodo])
 useEffect(()=>{reload();const onFocus=()=>reload();window.addEventListener('focus',onFocus);return()=>{seq.current++;window.removeEventListener('focus',onFocus)}},[reload])
 async function guardar(plan){if(!uid)throw new Error('Sesión no disponible');const {error}=await supabase.from('planificacion_mensual').upsert({...plan,user_id:uid,periodo:periodo+'-01',updated_at:new Date().toISOString()},{onConflict:'user_id,periodo'});if(error)throw error;await reload()}
 return {data:data?.uid===uid&&data?.periodo===periodo?data:null,error,loading,reload,guardar}
}
