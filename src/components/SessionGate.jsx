import {bindHandsFreeAccess} from '../lib/handsFree'
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,useCallback} from 'react'
import {createPortal} from 'react-dom'
import {Fingerprint,ShieldCheck} from 'lucide-react'
import {nativeAndroid,sessionSecurity} from '../lib/nativeSession'
import SplashScreen from './SplashScreen'
import './session-security.css'
const GateContext=createContext(null)
const keyFor=id=>`mf-bio-v214:${id}`
const launchDeadline=Date.now()+2400
export const remainingNativeSplash=()=>Math.max(0,launchDeadline-Date.now())
export function useSessionAccess(){const gate=useContext(GateContext);return {locked:gate?.locked??false,canAccess:gate?.canAccess??always}}
const always=()=>true
export default function SessionGate({user,loading,signOut,children}) {
  if(!nativeAndroid || !user)return children
  return <NativeGate key={user.id} id={user.id} loading={loading} signOut={signOut}>{children}</NativeGate>
}
function NativeGate({id,loading,signOut,children}) {
  const [enabled,setEnabled]=useState(()=>localStorage.getItem(keyFor(id))==='1')
  const [locked,setLocked]=useState(enabled),[available,setAvailable]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const [foreground,setForeground]=useState(!document.hidden),[initial,setInitial]=useState(()=>remainingNativeSplash()>0),[attempted,setAttempted]=useState(false)
  const inFlight=useRef(false), enabledRef=useRef(enabled), lockedRef=useRef(enabled), foregroundRef=useRef(!document.hidden), generation=useRef(0), alive=useRef(true)
  const canAccess=useCallback(()=>!lockedRef.current,[])
  useLayoutEffect(()=>bindHandsFreeAccess(id,canAccess),[id,canAccess])
  const lock=useCallback(()=>{foregroundRef.current=false;setForeground(false)},[])
  const resume=useCallback(()=>{foregroundRef.current=true;setForeground(true)},[])
  useEffect(()=>{alive.current=true;let active=true;const handles=[];const vis=()=>{if(document.hidden)lock();else resume()};document.addEventListener('visibilitychange',vis);for(const [event,fn] of [['background',lock],['foreground',resume]])sessionSecurity.addListener(event,fn).then(h=>{if(active)handles.push(h);else h.remove()}).catch(()=>{});sessionSecurity.availability().then(r=>{if(active)setAvailable(r.available===true)}).catch(()=>{});return()=>{alive.current=false;active=false;handles.forEach(h=>h.remove());document.removeEventListener('visibilitychange',vis)}},[lock,resume])
  useEffect(()=>{const t=setTimeout(()=>setInitial(false),remainingNativeSplash());return()=>clearTimeout(t)},[])
  useLayoutEffect(()=>{if(!locked)return;document.body.classList.add('mf-bio-locked');return()=>document.body.classList.remove('mf-bio-locked')},[locked])
  const verify=useCallback(async()=>{if(inFlight.current||!foregroundRef.current||document.hidden)return false;inFlight.current=true;const epoch=generation.current;setBusy(true);setError('');try{await sessionSecurity.authenticate();return alive.current&&epoch===generation.current&&foregroundRef.current&&!document.hidden}catch{if(alive.current)setError('No se pudo verificar tu identidad. Inténtalo nuevamente.');return false}finally{inFlight.current=false;if(alive.current)setBusy(false)}},[])
  const unlock=useCallback(async()=>{setAttempted(true);if(await verify()){lockedRef.current=false;setLocked(false)}},[verify])
  useEffect(()=>{if(!locked||loading||initial||!foreground||attempted||busy)return;const t=setTimeout(()=>{if(foregroundRef.current&&!document.hidden)unlock()},150);return()=>clearTimeout(t)},[locked,loading,initial,foreground,attempted,busy,unlock])
  async function toggle(){if(!await verify())return;const next=!enabled;localStorage.setItem(keyFor(id),next?'1':'0');enabledRef.current=next;setEnabled(next);lockedRef.current=false;setLocked(false)}
  async function logout(){setBusy(true);try{const r=await signOut();if(r?.error)throw r.error;localStorage.removeItem(keyFor(id))}catch{setError('No se pudo cerrar la sesión. Reintenta con conexión.')}finally{if(alive.current)setBusy(false)}}
  return <GateContext.Provider value={{enabled,available,busy,error,toggle,locked,canAccess}}>{children}{locked&&createPortal(<main className="mf-session-lock" aria-label="Acceso protegido">{initial?<SplashScreen/>:<><div className="mf-session-preview" aria-hidden="true"><div className="mf-session-preview-header"><strong>Glacio</strong><div/><div/></div><div/><div/><div/></div><div className="mf-session-card mf-session-front"><Fingerprint size={46}/><h1>Acceso protegido</h1>{!attempted||busy?<p>Verifica tu identidad para continuar.</p>:<><p>Desbloquea con la biometría de tu dispositivo.</p><button disabled={busy} onClick={unlock}>Desbloquear</button><button className="mf-session-secondary" disabled={busy} onClick={logout}>Cerrar sesión e ingresar de nuevo</button>{error&&<p role="alert">{error}</p>}</>}</div></>}</main>,document.body)}</GateContext.Provider>
}
export function BiometricSettings(){const gate=useContext(GateContext);if(!gate)return null;return <section className="mf-biometric-settings"><div><ShieldCheck size={20}/><strong>Sesión persistente</strong></div><p>Tu sesión permanece abierta mientras sea válida.</p><div><Fingerprint size={22}/><strong>Desbloqueo biométrico</strong><button type="button" role="switch" aria-label="Desbloqueo biométrico" aria-checked={gate.enabled} disabled={gate.busy||(!gate.available&&!gate.enabled)} onClick={gate.toggle} className={'mf-bio-switch '+(gate.enabled?'on':'')}><span/></button></div><p>{gate.available?'Opcional. Solicita biometría al iniciar la app o entrar en una nueva sesión. No vuelve a bloquear al regresar de otras aplicaciones.':'Necesitas Android 11 o superior y biometría segura configurada.'}</p>{gate.error&&<p role="alert">{gate.error}</p>}</section>}
