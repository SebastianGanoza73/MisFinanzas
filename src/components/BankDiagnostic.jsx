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
  const [online,setOnline] = useState(navigator.onLine)
  const refresh = async () => { if (!android || !owner) return; setS(await bankNative.status({owner})); setMessage(bankSyncMessage) }
  useEffect(() => {
    let alive = true
    setS(null)
    const update = async () => { if (!android || !owner) return; try { const next = await bankNative.status({owner}); if(alive){setS(next);setMessage(bankSyncMessage)} } catch { if(alive)setError('Detector no disponible') } }
    const network = () => setOnline(navigator.onLine)
    update(); const timer = setInterval(update,2500)
    window.addEventListener('online',network); window.addEventListener('offline',network); document.addEventListener('visibilitychange',update)
    return () => {alive=false;clearInterval(timer);window.removeEventListener('online',network);window.removeEventListener('offline',network);document.removeEventListener('visibilitychange',update)}
  },[owner,android])
  async function act(fn){setBusy(true);setError('');try{await fn();await refresh()}catch{setError('No se pudo completar la acción. Revisa el permiso o vuelve a abrir la app.')}finally{setBusy(false)}}
  const active = !!(s?.allowed && s?.enabled)
  return <section className="mf-bank-page" aria-label="Automatización bancaria">
    <header className="mf-bank-header"><button type="button" onClick={onClose} aria-label="Volver a Ajustes"><ArrowLeft size={22}/></button><div><h1>Automatización</h1><p>Gestiona tus movimientos automáticos</p></div></header>
    <div className="mf-bank-hero">
      <div className="mf-bank-row"><span className="mf-bank-scan"><ScanLine size={25}/></span><div className="mf-bank-grow"><strong>{!android?'Disponible en Android':!s?'Comprobando detector…':active?(s.connected?'Detector operativo':'Esperando conexión'):'Detector pausado'}</strong><small>{active?(s.connected?'Servicio Android conectado':'Android aún no conecta el servicio'):'Detección de ingresos de Yape'}</small></div><button type="button" role="switch" aria-label="Detección automática" aria-checked={active} className={'mf-bank-switch '+(active?'on':'')} disabled={busy||!android||!owner||!s} onClick={()=>act(()=>!s.allowed&&!s.enabled?bankNative.openSettings():bankNative.enable({owner,enabled:!s.enabled}))}><span/></button></div>
      <div className="mf-bank-stats"><div><small>Por sincronizar</small><b>{s?.queued ?? '—'}</b></div><div><small>Conexión del dispositivo</small><strong>{online?<CheckCircle2 size={17}/>:<WifiOff size={17}/>} {online?'En línea':'Sin conexión'}</strong></div></div>
    </div>
    <h2>Aplicaciones financieras</h2><div className="mf-bank-card">
      {[['Yape','yape','Detección de ingresos'],['Plin','plin','Próximamente'],['BCP','bcp','Próximamente']].map(([name,cls,description],i)=><div className="mf-bank-row mf-bank-item" key={name}><span className={'mf-bank-brand '+cls}>{name}</span><div className="mf-bank-grow"><strong>{name}</strong><small>{description}</small></div>{i===0?<CheckCircle2 size={21} className="mf-bank-green"/>:<Lock size={18} className="mf-bank-muted"/>}</div>)}
    </div>
    <h2>Notificaciones de PIPO</h2><div className="mf-bank-card">
      <div className="mf-bank-row mf-bank-item"><div className="mf-bank-grow"><strong>Avisarme al detectar movimientos</strong><small>{s?.pipoEnabled?(s.pipoAllowed?'Notificaciones activadas':'Permiso de avisos pendiente'):'Desactivadas en este dispositivo'}</small></div><button type="button" role="switch" aria-label="Notificaciones de PIPO" aria-checked={!!s?.pipoEnabled} className={'mf-bank-switch '+(s?.pipoEnabled?'on':'')} disabled={busy||!android||!owner||(!s?.enabled&&!s?.pipoEnabled)} onClick={()=>act(()=>bankNative.configurePipo({owner,enabled:!s.pipoEnabled}))}><span/></button></div>
      {s?.pipoEnabled&&!s?.pipoAllowed&&<button type="button" className="mf-bank-row mf-bank-item mf-bank-action" onClick={()=>act(()=>bankNative.openPipoSettings())}>Permitir avisos en Android</button>}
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
    <details className="mf-bank-card mf-bank-details"><summary><Settings2 size={19}/> Privacidad, permisos y diagnóstico</summary><p>Android concede acceso amplio a notificaciones. El detector filtra Yape. La sincronización requiere abrir Glacio con una sesión válida. No se detectan egresos de Yape sin notificación.</p><p>Permiso: {s?.allowed?'Concedido':'Pendiente'} · Detector: {active?'Activo':'Pausado'}</p><p>Servicio Android: {s?.connected?'Conectado':'No conectado'}</p><button type="button" disabled={!android||busy||!active||s?.connected} onClick={()=>act(()=>bankNative.reconnect())}>Reconectar detector</button><button type="button" disabled={!android||busy} onClick={()=>act(()=>bankNative.openSettings())}>Abrir permiso de Android</button><button type="button" className="mf-bank-delete" disabled={busy||!s?.queued} onClick={()=>{if(window.confirm('¿Eliminar los ingresos locales aún no sincronizados? Esta acción no se puede deshacer.'))act(()=>bankNative.clearPending({owner}))}}>Limpiar cola local</button><small>Los movimientos ya enviados a Avisos no se eliminan.</small></details>
  </section>
}
