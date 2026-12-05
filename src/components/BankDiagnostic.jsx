import BankSmartSetup from './BankSmartSetup'
import {confirmGlacio} from '../lib/glacioDialog'
import {SmartScanButton} from './SmartScan'
import PipoRules from './PipoRules'
import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { ArrowLeft, ScanLine, ShieldCheck, CheckCircle2, Lock, RefreshCw, History, ChevronRight, Settings2, WifiOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { bankNative, syncBank, bankSyncMessage } from '../lib/bankSync'
import './bank-automation.css'

export default function BankDiagnostic({ onClose }) {
  const { user } = useAuth()
  const owner = user?.id
  const android = Capacitor.getPlatform() === 'android'
  const [s, setS] = useState(null), [busy,setBusy] = useState(false), [error,setError] = useState(''), [message,setMessage] = useState('')
  const [noticeTest,setNoticeTest] = useState('')
  const [online,setOnline] = useState(navigator.onLine)
  const refresh = async () => { if (!android || !owner) return; const next = await bankNative.status({owner}); setS(next); setMessage(bankSyncMessage); return next }
  useEffect(() => {
    let alive = true
    setS(null)
    const update = async () => { if (!android || !owner || document.hidden) return; try { const next = await bankNative.status({owner}); if(alive){setS(next);setMessage(bankSyncMessage)} } catch { if(alive)setError('Detector no disponible') } }
    const network = () => setOnline(navigator.onLine)
    update(); const timer = setInterval(update,2500)
    window.addEventListener('online',network); window.addEventListener('offline',network); document.addEventListener('visibilitychange',update)
    return () => {alive=false;clearInterval(timer);window.removeEventListener('online',network);window.removeEventListener('offline',network);document.removeEventListener('visibilitychange',update)}
  },[owner,android])
  async function act(fn){setBusy(true);setError('');try{await fn();await refresh()}catch{setError('No se pudo completar la acción. Revisa el permiso o vuelve a abrir la app.')}finally{setBusy(false)}}
  const active = !!(s?.allowed && s?.enabled)
  const [retrying,setRetrying] = useState(false)
  const [retryNote,setRetryNote] = useState('')
  async function retry(){
    setRetrying(true);setRetryNote('');setError('')
    try {
      const response = await bankNative.reconnect({owner})
      const next = await refresh()
      if (next?.connected) setRetryNote('Detector conectado correctamente.')
      else if (response?.result==='rate_limited') setRetryNote('Ya solicitaste una reconexión. Intenta de nuevo en 3 segundos.')
      else if (response?.result==='failed') setRetryNote('Android rechazó la solicitud. Revisa el diagnóstico.')
      else if (response?.result==='requested') setRetryNote('Solicitud enviada a Android. Esperando conexión del servicio.')
      else setRetryNote('No se pudo confirmar la solicitud. Comprueba la versión nativa en el diagnóstico.')
    }
    catch{setError('No se pudo solicitar la reconexión. Comprueba el permiso de Android.')}
    finally{setRetrying(false)}
  }
  const testNotice=()=>act(async()=>{const r=await bankNative.testPipo({owner});setNoticeTest(r.result==='submitted'?'Aviso enviado a Android. Comprueba la barra de notificaciones.':'No se pudo enviar el aviso. Revisa los permisos.')})
  return <section className="mf-bank-page" aria-label="Automatización bancaria">
    <header className="mf-bank-header"><button type="button" onClick={onClose} aria-label="Volver a Ajustes"><ArrowLeft size={22}/></button><div><h1>Automatización</h1><p>Detecta tus movimientos con PIPO · V4.10.5</p></div></header>
    <div className="mf-bank-hero">
      <div className="mf-bank-row"><span className="mf-bank-scan"><ScanLine size={25}/></span><div className="mf-bank-grow"><strong>{!android?'Disponible en Android':!s?'Comprobando detector…':!s.allowed?'Permiso pendiente':active?(s.connected?'Detector operativo':'Esperando conexión'):'Detector pausado'}</strong><small>{android&&s&&!s.allowed?'Autoriza el acceso a notificaciones':active?(s.connected?'Servicio Android conectado':'Reconexión automática en espera'):'Detección de ingresos de Yape'}</small></div><button type="button" role="switch" aria-label="Detección automática" aria-checked={active} className={'mf-bank-switch '+(active?'on':'')} disabled={busy||!android||!owner||!s} onClick={()=>act(()=>!s.allowed?bankNative.openSettings():bankNative.enable({owner,enabled:!s.enabled}))}><span/></button></div>
      <div className="mf-bank-stats"><div><small>Por sincronizar</small><b>{s?.queued ?? '—'}</b></div><div><small>Conexión del dispositivo</small><strong>{online?<CheckCircle2 size={17}/>:<WifiOff size={17}/>} {online?'En línea':'Sin conexión'}</strong></div></div>
    </div>
    {android&&s&&owner&&<BankSmartSetup key={owner} s={s} owner={owner} busy={busy||retrying} act={act} retry={retry} onTest={testNotice}/>}
    {error&&<p className="mf-bank-error" role="alert">{error}</p>}
    {retryNote&&<p role="status" className="mf-bank-retry-note">{s?.connected?'Detector conectado correctamente.':retryNote}</p>}
    {noticeTest&&<p className="mf-bank-message" role="status">{noticeTest}</p>}
    <h2>Aplicaciones financieras</h2><div className="mf-bank-card">
      {[['Yape','yape','Ingresos automáticos · egresos con Smart Scan o registro manual'],['Plin','plin','Registro manual y Smart Scan · detección aún no disponible'],['BCP','bcp','Registro manual y Smart Scan · detección aún no disponible']].map(([name,cls,description],i)=><div className="mf-bank-row mf-bank-item" key={name}><span className={'mf-bank-brand '+cls}>{name}</span><div className="mf-bank-grow"><strong>{name}</strong><small>{description}</small></div>{i===0?<CheckCircle2 size={21} className="mf-bank-green"/>:<Lock size={18} className="mf-bank-muted"/>}</div>)}
    </div>
    <h2>Notificaciones de PIPO</h2><div className="mf-bank-card">
      <div className="mf-bank-row mf-bank-item"><div className="mf-bank-grow"><strong>Avisarme al detectar movimientos</strong><small>{s?.pipoEnabled?(s.pipoAllowed?'Notificaciones activadas':s.pipoReason==='channel_blocked'?'Canal de PIPO bloqueado':'Permiso de avisos pendiente'):'Desactivadas en este dispositivo'}</small></div><button type="button" role="switch" aria-label="Notificaciones de PIPO" aria-checked={!!s?.pipoEnabled} className={'mf-bank-switch '+(s?.pipoEnabled?'on':'')} disabled={busy||!android||!owner||(!s?.enabled&&!s?.pipoEnabled)} onClick={()=>act(()=>bankNative.configurePipo({owner,enabled:!s.pipoEnabled}))}><span/></button></div>
      {s?.pipoEnabled&&!s?.pipoAllowed&&<button type="button" className="mf-bank-row mf-bank-item mf-bank-action" onClick={()=>act(()=>bankNative.openPipoSettings())}>Permitir avisos en Android</button>}
      {android&&active&&<button type="button" className="mf-bank-row mf-bank-item mf-bank-action" disabled={busy||!s?.pipoEnabled||!s?.pipoAllowed} onClick={testNotice}>Enviar aviso de prueba</button>}
      <p className="mf-bank-message">Las acciones abren Glacio. La privacidad en pantalla bloqueada depende también de tus ajustes de Android.</p>
    </div>
    {android&&owner&&<PipoRules key={owner} owner={owner}/>}
    <SmartScanButton/>
    <h2>Actividad</h2><div className="mf-bank-card">
      <div className="mf-bank-row mf-bank-item"><History size={21} className="mf-bank-green"/><div className="mf-bank-grow"><strong>Última detección</strong><small>{s?.result||'Sin eventos'}{s?.lastAt?` · ${new Date(s.lastAt).toLocaleString('es-PE')}`:''}</small></div></div>
      <button type="button" className="mf-bank-row mf-bank-item mf-bank-action" disabled={busy||!android||!owner||!s} onClick={()=>act(syncBank)}><RefreshCw size={21}/><span className="mf-bank-grow">Sincronizar ahora</span><ChevronRight size={18}/></button>
      {message&&<p className="mf-bank-message" role="status">{message}</p>}{error&&<p className="mf-bank-error" role="alert">{error}</p>}
    </div>
    <div className="mf-bank-privacy mf-bank-row"><ShieldCheck size={25}/><div className="mf-bank-grow"><strong>Privacidad desde el dispositivo</strong><small>Solo se envían importe, fecha, identificador, entidad, tipo y moneda. Nunca el mensaje original ni códigos de seguridad.</small></div></div>
    <details className="mf-bank-card mf-bank-details"><summary><Settings2 size={19}/> Diagnóstico avanzado</summary><p>Android concede acceso amplio a notificaciones. Glacio registra únicamente el formato autorizado de ingresos de Yape. La captura puede funcionar con la app cerrada si Android mantiene el servicio activo. Si se desconecta, Glacio solicita reconexión y recupera avisos de Yape que sigan activos desde la autorización. No puede recuperar avisos que Android ya eliminó. Para sincronizar, abre Glacio con una sesión válida y conexión. La detección automática de Plin, BCP y egresos aún no está habilitada. Puedes registrar esos movimientos manualmente o revisar sus comprobantes con Smart Scan.</p><p>Permiso: {s?.allowed?'Concedido':'Pendiente'} · Detector: {active?'Activo':'Pausado'}</p><p>Servicio Android: {s?.connected?'Conectado':'No conectado'}</p><p>Versión nativa: {s?.nativeDetectorVersion||'No identificada'} · Estado del servicio: {({'not_created':'No iniciado','created':'Creado, pendiente de conexión','connected':'Conectado','disconnected':'Desconectado','destroyed':'Finalizado'})[s?.lifecycle]||'Desconocido'}</p>{s?.lastRequestAt>0&&<p>Última solicitud: {new Date(s.lastRequestAt).toLocaleTimeString('es-PE')} · {s.connected?'Conectado':s.requestState==='failed'?'Error':Date.now()-s.lastRequestAt>=10000?'Sin confirmación':'Pendiente'}</p>}<button type="button" disabled={!android||busy||retrying||!active||s?.connected} onClick={retry}>{retrying?'Solicitando…':'Reconectar detector'}</button>{retryNote&&<p className="mf-bank-retry-note" role="status">{s?.connected?'Detector conectado correctamente.':retryNote}</p>}{error&&<p className="mf-bank-error" role="alert">{error}</p>}<button type="button" disabled={!android||busy} onClick={()=>act(()=>bankNative.openSettings())}>Abrir permiso de Android</button><button type="button" className="mf-bank-delete" disabled={busy||!s?.queued} onClick={async()=>{if(await confirmGlacio('Los ingresos locales aún no sincronizados se perderán. Esta acción no se puede deshacer.',{title:'¿Limpiar cola local?',accept:'Eliminar',tone:'danger'}))act(()=>bankNative.clearPending({owner}))}}>Limpiar cola local</button><small>Los movimientos ya enviados a Avisos no se eliminan.</small></details>
  </section>
}
