import {bindHandsFreeAccess} from '../lib/handsFree'
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,useCallback} from 'react'
import {createPortal} from 'react-dom'
import {Fingerprint,ShieldCheck,Delete,LockKeyhole,ChevronRight,LoaderCircle,LogOut,Timer,Clock3,X} from 'lucide-react'
import {nativeAndroid,sessionSecurity} from '../lib/nativeSession'
import {initialAccess,weakPin,pinError,bioKey,skipKey,lockDelayKey,normalizeLockDelay,mayResume,formatCooldown,SCAN_GRACE_MS} from '../lib/easyAccess.mjs'
import SplashScreen from './SplashScreen'
import './session-security.css'
const GateContext=createContext(null)
const launchDeadline=Date.now()+2400
export const remainingNativeSplash=()=>Math.max(0,launchDeadline-Date.now())
export function useSessionAccess(){const gate=useContext(GateContext);return {locked:gate?.locked??false,canAccess:gate?.canAccess??always,beginScan:gate?.beginScan??(()=>()=>{})}}
const always=()=>true
const readFlag=key=>{try{return localStorage.getItem(key)==='1'}catch{return false}}
export default function SessionGate({user,loading,signOut,children}) {
 if(!nativeAndroid || !user)return children
 return <NativeGate key={user.id} id={user.id} loading={loading} signOut={signOut}>{children}</NativeGate>
}
function NativeGate({id,loading,signOut,children}){
 const [mode,setMode]=useState('loading'),[configured,setConfigured]=useState(false),[bio,setBio]=useState(()=>readFlag(bioKey(id)))
 const [available,setAvailable]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[retryAt,setRetryAt]=useState(0),[tick,setTick]=useState(Date.now()),[resetCount,setResetCount]=useState(0),[initial,setInitial]=useState(()=>remainingNativeSplash()>0)
 const [delay,setDelay]=useState(()=>{try{return normalizeLockDelay(localStorage.getItem(lockDelayKey(id)))}catch{return 0}})
 const delayRef=useRef(delay),snapshot=useRef(null),pause=useRef(null),scanLease=useRef(null),resumeId=useRef(0)
 const modeRef=useRef('loading'),configuredRef=useRef(false),bioRef=useRef(bio),foreground=useRef(!document.hidden),generation=useRef(0),inFlight=useRef(false),alive=useRef(true),loadId=useRef(0)
 const setScreen=useCallback(next=>{modeRef.current=next;setMode(next);setError('');setResetCount(n=>n+1)},[])
 const canAccess=useCallback(()=>modeRef.current==='none'&&foreground.current,[])
 const locked=mode!=='none'
 useLayoutEffect(()=>bindHandsFreeAccess(id,canAccess),[id,canAccess])
 useLayoutEffect(()=>{if(!locked)return;const root=document.getElementById('root');document.activeElement?.blur?.();root?.setAttribute('inert','');document.body.classList.add('mf-bio-locked');return()=>{root?.removeAttribute('inert');document.body.classList.remove('mf-bio-locked')}},[locked])
 const setCooldown=useCallback(seconds=>{setTick(Date.now());setRetryAt(seconds>0?Date.now()+seconds*1000:0)},[])
 const load=useCallback(async()=>{
  const request=++loadId.current;setScreen('loading')
  try{const state=await sessionSecurity.pinStatus({owner:id});snapshot.current=await sessionSecurity.privacyState().catch(()=>null);if(!alive.current||loadId.current!==request)return
   configuredRef.current=state.configured===true;setConfigured(configuredRef.current);setCooldown(Number(state.retrySeconds)||0)
   setScreen(initialAccess({configured:configuredRef.current,bio:bioRef.current,skipped:readFlag(skipKey(id))}))
  }catch{if(alive.current&&loadId.current===request){setScreen('error');setError('No pudimos cargar tu acceso seguro. Reintenta o ingresa nuevamente.')}}
 },[id,setScreen,setCooldown])
 useEffect(()=>{alive.current=true;let active=true;void load();sessionSecurity.availability().then(r=>{if(active)setAvailable(r.available===true)}).catch(()=>{});return()=>{alive.current=false;active=false;loadId.current++}},[load])
 useEffect(()=>{const t=setTimeout(()=>setInitial(false),remainingNativeSplash());return()=>clearTimeout(t)},[])
 useEffect(()=>{if(!retryAt)return;const t=setInterval(()=>{const now=Date.now();setTick(now);if(now>=retryAt){setRetryAt(0);setError(old=>old.startsWith('Demasiados intentos')?'':old)}},1000);return()=>clearInterval(t)},[retryAt])
 const retrySeconds=Math.max(0,Math.ceil((retryAt-tick)/1000))
 // Only an unlocked, foreground account can start an in-app scanner excursion.
 const beginScan=useCallback(()=>{if(!canAccess()||document.hidden)return ()=>{};const lease={started:Date.now()};scanLease.current=lease;return ()=>{lease.cancelled=true;if(scanLease.current===lease)scanLease.current=null}},[canAccess])
 const background=useCallback(()=>{
  resumeId.current++
  if(!foreground.current)return
  foreground.current=false;generation.current++
  const now=Date.now(),lease=scanLease.current;scanLease.current=null
  if(configuredRef.current||bioRef.current){
   if(modeRef.current==='none'){pause.current={at:now,screen:snapshot.current,scan:lease&&now>=lease.started&&now-lease.started<SCAN_GRACE_MS?lease:null};setScreen('paused')}
   else if(modeRef.current!=='paused'&&modeRef.current!=='loading')setScreen('unlock')
  }else setResetCount(n=>n+1)
 },[setScreen])
 const screenOff=useCallback(()=>{background();scanLease.current=null;if(pause.current)pause.current.force=true},[background])
 const resume=useCallback(async()=>{
  if(document.hidden)return
  const request=++resumeId.current
  const state=await sessionSecurity.privacyState().catch(()=>null)
  if(!alive.current||request!==resumeId.current||document.hidden)return
  if(state&&state.interactive===false)return
  const pending=pause.current;pause.current=null;if(pending)scanLease.current=null;snapshot.current=state
  foreground.current=true;setTick(Date.now())
  if(modeRef.current==='paused'){
   const unchanged=!!pending?.screen?.monitoring&&!!state?.monitoring&&pending.screen.epoch===state.epoch&&!pending.force
   const elapsed=pending?Date.now()-pending.at:Infinity
   setScreen(mayResume({elapsed,delay:delayRef.current,scan:!!pending?.scan&&!pending.scan.cancelled&&Date.now()>=pending.scan.started&&Date.now()-pending.scan.started<SCAN_GRACE_MS,screenUnchanged:unchanged,interactive:state?.interactive===true})?'none':'unlock')
  }
 },[setScreen])
 useEffect(()=>{let active=true;const handles=[];const vis=()=>document.hidden?background():void resume();document.addEventListener('visibilitychange',vis);for(const [event,fn] of [['background',background],['foreground',resume],['screenOff',screenOff]])sessionSecurity.addListener(event,fn).then(h=>{if(active)handles.push(h);else h.remove()}).catch(()=>{});return()=>{active=false;handles.forEach(h=>h.remove());document.removeEventListener('visibilitychange',vis)}},[background,resume,screenOff])
 function updateDelay(value){const next=normalizeLockDelay(value);localStorage.setItem(lockDelayKey(id),String(next));delayRef.current=next;setDelay(next)}
 async function task(run){if(inFlight.current||!foreground.current||document.hidden)return;inFlight.current=true;setBusy(true);setError('');const epoch=generation.current;try{await run(()=>alive.current&&epoch===generation.current&&foreground.current&&!document.hidden)}catch{if(alive.current){setError('No pudimos completar el acceso. Inténtalo nuevamente.');setResetCount(n=>n+1)}}finally{inFlight.current=false;if(alive.current)setBusy(false)}}
 function unlockPin(pin){void task(async current=>{const result=await sessionSecurity.pinVerify({owner:id,pin});if(!alive.current)return;setCooldown(Number(result.retrySeconds)||0);if(!current())return;if(result.ok)setScreen('none');else{setError(pinError(result));setResetCount(n=>n+1)}})}
 function savePin(pin,old){void task(async current=>{const result=await sessionSecurity.pinSet({owner:id,pin,...(old?{current:old}:{})});if(!alive.current)return;setCooldown(Number(result.retrySeconds)||0);if(!result.ok){if(current()){setError(pinError(result));setResetCount(n=>n+1)}return}configuredRef.current=true;setConfigured(true);localStorage.setItem(skipKey(id),'1');if(!current()){setScreen('unlock');return}setScreen(!old&&available&&!bioRef.current?'offerBio':'none')})}
 function fingerprint(enable=false){void task(async current=>{await sessionSecurity.authenticate();if(!current())return;if(enable){localStorage.setItem(bioKey(id),'1');localStorage.setItem(skipKey(id),'1');bioRef.current=true;setBio(true)}setScreen('none')})}
 function toggleBio(){if(!bio){fingerprint(true);return}void task(async current=>{await sessionSecurity.authenticate();if(!current())return;localStorage.removeItem(bioKey(id));localStorage.setItem(skipKey(id),'1');bioRef.current=false;setBio(false)})}
 function skip(){localStorage.setItem(skipKey(id),'1');setScreen('none')}
 function removePin(pin){void task(async current=>{const result=await sessionSecurity.pinRemove({owner:id,pin});if(!alive.current)return;setCooldown(Number(result.retrySeconds)||0);if(!result.ok){if(current()){setError(pinError(result));setResetCount(n=>n+1)}return}configuredRef.current=false;setConfigured(false);localStorage.setItem(skipKey(id),'1');if(current())setScreen('none');else setScreen(bioRef.current?'unlock':'none')})}

 function logout(reset){void task(async()=>{const result=await signOut('local');if(result?.error)throw result.error;if(reset){await sessionSecurity.pinReset({owner:id});localStorage.removeItem(bioKey(id));localStorage.removeItem(skipKey(id))}})}
 const [confirmLogout,setConfirmLogout]=useState(null)
 useEffect(()=>{setConfirmLogout(null)},[mode,resetCount])
 const key=mode+':'+resetCount
 return <GateContext.Provider value={{configured,bio,available,busy,error,toggleBio,locked,canAccess,beginScan,delay,updateDelay,removePin:()=>setScreen('remove'),openPin:()=>setScreen(configured?'change':'setup')}}>{children}{locked&&createPortal(<LockCurtain>{initial||loading?<SplashScreen/>:<section className="mf-easy-card" aria-labelledby="mf-easy-title">
 <div className="mf-easy-content" inert={!!confirmLogout}><div className="mf-easy-top"><div className="mf-easy-brand"><img src="/glacio/logos/glacio-isotype.webp" alt=""/><strong>Glacio</strong></div>{mode==='unlock'&&<button type="button" className="mf-easy-exit" aria-label="Cambiar de cuenta o cerrar sesión" title="Cerrar sesión" disabled={busy} onClick={()=>setConfirmLogout('normal')}><LogOut size={21}/></button>}</div>
 {mode==='paused'?<><div className="mf-easy-emblem"><ShieldCheck size={28}/></div><h1 id="mf-easy-title">Protegiendo tu acceso</h1><p>Comprobando el regreso a Glacio.</p></>:mode==='loading'?<><LoaderCircle className="mf-easy-spin" size={30}/><h1 id="mf-easy-title">Preparando tu acceso</h1></>:mode==='error'?<><h1 id="mf-easy-title">Acceso protegido</h1><button className="mf-easy-primary" disabled={busy} onClick={load}>Reintentar</button><button className="mf-easy-link" disabled={busy} onClick={()=>setConfirmLogout('normal')}>Volver a iniciar sesión</button></>:mode==='offerBio'?<><div className="mf-easy-emblem"><Fingerprint size={34}/></div><h1 id="mf-easy-title">Un toque y listo</h1><p>Activa la huella para entrar aún más rápido. Tu PIN seguirá disponible.</p><button className="mf-easy-primary" disabled={busy} onClick={()=>fingerprint(true)}>Activar huella</button><button className="mf-easy-link" disabled={busy} onClick={skip}>Ahora no</button></>:mode==='setup'||mode==='change'?<PinSetup key={key} change={mode==='change'} busy={busy} cooling={retrySeconds>0} onSave={savePin} onCancel={skip} offerBio={mode==='setup'&&available&&!bio?()=>fingerprint(true):null}/>:mode==='remove'?<><div className="mf-easy-emblem"><LockKeyhole size={28}/></div><h1 id="mf-easy-title">Desactivar PIN</h1><p>Confirma tu PIN actual. {bio?'Podrás seguir usando la huella.':'Glacio quedará sin bloqueo local.'}</p><PinEntry key={key} busy={busy} cooling={retrySeconds>0} onSubmit={removePin} label="PIN actual"/><button className="mf-easy-link" disabled={busy} onClick={skip}>Cancelar</button></>:<>
 <h1 id="mf-easy-title">¡Qué bueno verte!</h1><p>{configured?'Ingresa tu PIN para continuar.':'Verifica tu identidad para entrar a Glacio.'}</p>
 {retrySeconds>0&&configured&&<Cooldown seconds={retrySeconds}/>}
 {configured&&<PinEntry key={key} busy={busy} cooling={retrySeconds>0} onSubmit={unlockPin} label="PIN de acceso"/>}
 {bio&&<button className="mf-easy-bio" disabled={busy||!available} onClick={()=>fingerprint(false)}><Fingerprint size={23}/>Ingresar con huella digital</button>}
 {bio&&!available&&<p className="mf-easy-small">La biometría no está disponible en este momento.</p>}
 <button className="mf-easy-link" disabled={busy} onClick={()=>setConfirmLogout('reset')}>¿No puedes entrar?</button>
 </>}
 {retrySeconds>0&&mode!=='paused'&&mode!=='unlock'&&<Cooldown seconds={retrySeconds}/>}
 {error&&retrySeconds===0&&<p className="mf-easy-warning" role="alert">{error}</p>}
 <div className="mf-easy-footer"><ShieldCheck size={15}/> Tus datos, tu acceso.</div></div>
 {confirmLogout&&<div className="mf-easy-scrim" onClick={e=>{if(e.target===e.currentTarget&&!busy)setConfirmLogout(null)}}><div className="mf-easy-confirm" role="alertdialog" aria-labelledby="mf-exit-title"><button type="button" className="mf-easy-confirm-x" aria-label="Cerrar" disabled={busy} onClick={()=>setConfirmLogout(null)}><X size={20}/></button><div className="mf-easy-emblem"><LogOut size={27}/></div><strong id="mf-exit-title">{confirmLogout==='reset'?'Restablecer acceso':'¿Cerrar sesión?'}</strong><p>{confirmLogout==='reset'?'Vuelve a iniciar sesión con Google o tu correo para configurar otro PIN.':'Podrás iniciar sesión con otra cuenta. Tus registros se conservan.'}</p><button className="mf-easy-primary" disabled={busy} onClick={()=>logout(confirmLogout==='reset')}>Cerrar sesión</button><button className="mf-easy-link secondary" disabled={busy} onClick={()=>setConfirmLogout(null)}>Cancelar</button>{error&&<p role="alert" className="mf-easy-warning">{error}</p>}</div></div>}
 </section>}</LockCurtain>,document.body)}</GateContext.Provider>
}
function Cooldown({seconds}){return <div className="mf-easy-cooldown" role="status"><Timer size={22}/><div><strong>Demasiados intentos</strong><p>Vuelve a intentarlo en</p></div><span>{formatCooldown(seconds)}</span></div>}
function LockCurtain({children}){
 const ref=useRef(null)
 useLayoutEffect(()=>{const d=ref.current;if(!d.open)d.showModal();return()=>{if(d.open)d.close()}},[])
 return <dialog ref={ref} className="mf-session-lock" aria-label="Acceso protegido" aria-modal="true" onCancel={e=>e.preventDefault()}>{children}</dialog>
}
function PinEntry({busy,cooling=false,onSubmit,label}){
 const [pin,setPin]=useState('')
 function add(d){if(busy||cooling||pin.length>=6)return;setPin(v=>v.length<6?v+d:v)}
 function submit(e){e.preventDefault();if(busy||cooling||pin.length!==6)return;const value=pin;setPin('');onSubmit(value)}
 return <form className="mf-pin-form" onSubmit={submit} aria-label={label}>
 <div className="mf-pin-dots" aria-label={`${pin.length} de 6 dígitos ingresados`}>{Array.from({length:6},(_,i)=><span key={i} className={i<pin.length?'filled':''}/>)}</div>
 <div className="mf-pin-grid">{['1','2','3','4','5','6','7','8','9'].map(n=><button key={n} type="button" disabled={busy||cooling} onClick={()=>add(n)}>{n}</button>)}<span aria-hidden="true"/><button type="button" disabled={busy||cooling} onClick={()=>add('0')}>0</button><button type="button" disabled={busy||cooling||!pin.length} aria-label="Borrar último dígito" onClick={()=>setPin(v=>v.slice(0,-1))}><Delete size={22}/></button></div>
 <button className="mf-easy-primary" disabled={busy||cooling||pin.length!==6} type="submit">{cooling?'PIN bloqueado temporalmente':busy?'Espera un momento…':'Continuar'}</button></form>
}
function PinSetup({change,busy,cooling,onSave,onCancel,offerBio}){
 const [step,setStep]=useState(change?'old':'new'),[old,setOld]=useState(''),[first,setFirst]=useState(''),[error,setError]=useState('')
 function next(pin){setError('');if(step==='old'){setOld(pin);setStep('new');return}if(step==='new'){if(weakPin(pin)){setError('Evita secuencias y números repetidos.');return}setFirst(pin);setStep('confirm');return}if(first!==pin){setError('Los PIN no coinciden. Vuelve a elegirlo.');setFirst('');setStep('new');return}onSave(pin,old);setFirst('');setOld('')}
 return <><div className="mf-easy-emblem"><LockKeyhole size={29}/></div><h1 id="mf-easy-title">{step==='old'?'Tu PIN actual':step==='new'?'Crea tu PIN':'Confirma tu PIN'}</h1><p>{step==='old'?'Ingresa el PIN que utilizas actualmente.':step==='new'?'Elige seis dígitos para acceder sin volver a escribir tu contraseña.':'Repite los seis dígitos que elegiste.'}</p><PinEntry key={step} label="PIN personal" busy={busy} cooling={cooling} onSubmit={next}/>{error&&<p className="mf-easy-warning" role="alert">{error}</p>}<button className="mf-easy-link" disabled={busy} onClick={onCancel}>{change?'Cancelar':'Ahora no'}</button>{offerBio&&<button className="mf-easy-bio" disabled={busy} onClick={offerBio}><Fingerprint size={20}/>Usar solo huella</button>}</>
}
export function BiometricSettings(){const gate=useContext(GateContext);if(!gate)return null;const protectedAccess=gate.configured||gate.bio;return <section className="mf-biometric-settings"><div><ShieldCheck size={20}/><strong>Acceso rápido</strong><span className="mf-easy-status">{protectedAccess?'Activado':'Desactivado'}</span></div><p>Tu sesión permanece abierta mientras sea válida. Elige PIN, huella o ninguno. Estos métodos solo protegen el acceso en este teléfono.</p><button type="button" className="mf-easy-settings-row" disabled={gate.busy} onClick={gate.openPin}><LockKeyhole size={20}/><span>{gate.configured?'Cambiar PIN':'Configurar PIN'}</span><ChevronRight size={18}/></button>{gate.configured&&<button type="button" className="mf-easy-settings-row" disabled={gate.busy} onClick={gate.removePin}><LockKeyhole size={20}/><span>Desactivar PIN</span><ChevronRight size={18}/></button>}<div><Fingerprint size={22}/><strong>Huella digital</strong><button type="button" role="switch" aria-label="Desbloqueo biométrico" aria-checked={gate.bio} disabled={gate.busy||!gate.available} onClick={gate.toggleBio} className={'mf-bio-switch '+(gate.bio?'on':'')}><span/></button></div><p>{gate.available?'Opcional. Puedes usarla sin PIN.':'Configura una biometría segura en Android para utilizar esta opción.'}</p>{protectedAccess&&<div className="mf-easy-delay"><span><Clock3 size={19}/> Bloquear al salir de Glacio</span><div className="mf-easy-delay-options" role="group" aria-label="Tiempo de bloqueo">{[[0,'Al salir'],[60,'1 minuto'],[300,'5 minutos']].map(([value,label])=><button key={value} type="button" aria-pressed={gate.delay===value} disabled={gate.busy} onClick={()=>gate.updateDelay(value)}>{label}</button>)}</div><small>Al bloquear el teléfono o reiniciar Glacio, siempre se solicita el acceso rápido. Smart Scan tiene una excepción breve.</small></div>}{gate.error&&<p role="alert">{gate.error}</p>}</section>}
