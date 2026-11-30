import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase'
const supported=()=>window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window
async function registration(){return Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Service Worker no disponible. Prueba el build de producción.')),8000))])}
function keyBytes(key){const raw=atob(key.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(key.length/4)*4,'='));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
export default function PushConfiguracion({user}){
 const [id,setId]=useState(null),[busy,setBusy]=useState(true),[message,setMessage]=useState(''),[problem,setProblem]=useState(false)
 useEffect(()=>{let live=true;async function load(){try{if(!supported())return;const reg=await registration();const sub=await reg.pushManager.getSubscription();if(!sub)return;const {data,error}=await supabase.from('push_subscriptions').select('id').eq('user_id',user.id).eq('endpoint',sub.endpoint).maybeSingle();if(error)throw error;if(live)setId(data?.id||null)}catch(e){if(live){setMessage(e.message);setProblem(true)}}finally{if(live)setBusy(false)}}load();return()=>{live=false}},[user.id])
 async function run(action){setBusy(true);setMessage('');setProblem(false);try{
 if(action==='test'){const {data,error}=await supabase.functions.invoke('push-test',{body:{id}});if(error){let detail;try{detail=await error.context?.json()}catch{}throw new Error(detail?.error||error.message)}if(!data?.ok)throw new Error('No se confirmó el envío');setMessage('Envío aceptado por el proveedor. Comprueba tus notificaciones.');return}
 const reg=await registration();let sub=await reg.pushManager.getSubscription()
 if(action==='disable'){if(sub){const {error}=await supabase.from('push_subscriptions').delete().eq('user_id',user.id).eq('endpoint',sub.endpoint);if(error)throw error;await sub.unsubscribe()}setId(null);setMessage('Notificaciones desactivadas.');return}
 if(Notification.permission!=='granted')throw new Error('Permite las notificaciones en el navegador.')
 const key=import.meta.env.VITE_VAPID_PUBLIC_KEY;if(!key)throw new Error('Falta VITE_VAPID_PUBLIC_KEY en .env')
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(key)})
 const json=sub.toJSON();const row={user_id:user.id,endpoint:sub.endpoint,p256dh:json.keys.p256dh,auth:json.keys.auth}
 let result=await supabase.from('push_subscriptions').upsert(row,{onConflict:'endpoint'}).select('id').single()
 if(result.error)throw new Error('No se pudo registrar el dispositivo. Si pertenece a otra cuenta, desactiva su suscripción primero.')
 setId(result.data.id);setMessage('Dispositivo registrado. Ya puedes enviar una prueba.')
 }catch(e){setProblem(true);setMessage(e.message||'No se pudo completar la operación.')}finally{setBusy(false)}}
 async function activate(){if(Notification.permission==='default'){try{await Notification.requestPermission()}catch(e){setProblem(true);setMessage(e.message);return}}await run('enable')}
 if(!supported())return <p>Este navegador no admite Web Push en este contexto. Usa HTTPS o localhost y un navegador compatible.</p>
 return <div style={{display:'grid',gap:10,padding:'12px 0',borderBottom:'1px solid #88998844'}}><strong>Notificaciones de este dispositivo</strong><p>{id?'Dispositivo registrado':'Dispositivo no registrado'}</p><button type="button" className="av2-primary" disabled={busy} onClick={()=>id?run('disable'):activate()}>{busy?'Procesando…':id?'Desactivar notificaciones':'Activar notificaciones'}</button>{id&&<button type="button" disabled={busy} onClick={()=>run('test')}>Enviar notificación de prueba</button>}{message&&<p role={problem?'alert':'status'}>{message}</p>}</div>
}
