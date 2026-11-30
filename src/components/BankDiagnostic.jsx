import { useEffect, useState } from 'react'
import { Capacitor, registerPlugin } from '@capacitor/core'
const native = registerPlugin('BankDiagnostic')
export default function BankDiagnostic(){
 const [s,setS]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const refresh=async()=>{try{setS(await native.status());setError('')}catch(e){setError(e.message||'Detector no disponible')}}
 useEffect(()=>{if(Capacitor.getPlatform()!=='android')return;refresh();const t=setInterval(refresh,2500);return()=>clearInterval(t)},[])
 if(Capacitor.getPlatform()!=='android')return <p>Disponible únicamente en la aplicación Android.</p>
 async function act(fn){setBusy(true);try{await fn();await refresh()}catch(e){setError(e.message||'No se pudo completar')}finally{setBusy(false)}}
 return <div className="av2-form"><p>Prueba local de Yape. Android concede acceso amplio a notificaciones; MisFinanzas descarta las demás aplicaciones antes de leer su contenido. No se envían datos a Supabase ni se guardan mensajes originales.</p><p>Permiso: {s?.allowed?'Concedido':'Pendiente'} · Detector: {s?.enabled?'Activo':'Desactivado'}</p><button type="button" className="av2-primary" disabled={busy} onClick={()=>act(()=>native.openSettings())}>Abrir permiso de Android</button><button type="button" disabled={busy||!s||(!s.allowed&&!s.enabled)} onClick={()=>act(()=>native.enable({enabled:!s.enabled}))}>{s?.enabled?'Desactivar y limpiar diagnóstico':'Activar prueba local'}</button><p role="status">{s?.result||'Sin eventos'}{s?.lastAt?` · ${new Date(s.lastAt).toLocaleString('es-PE')}`:''}</p>{error&&<p role="alert">{error}</p>}</div>
}
