import {confirmDiscard} from '../lib/glacioDialog'
import PipoActivityDialog from './PipoActivityDialog'
import {recordActivity} from '../lib/pipoActivity.mjs'
import {parseInsights} from '../lib/pipoInsights.mjs'
import PipoInsights from './PipoInsights'
import PipoMemoryDialog from './PipoMemoryDialog'
import {parseMemory,resolveMemoryCategory,memoryQuestion,memoryAnswer} from '../lib/pipoMemory.mjs'
import {readMemory,learnMemory} from '../lib/pipoMemoryStore'
import PipoActionCard from './PipoActionCard'
import {parseAction,actionReceipt,limaToday,contextualBudgetAction} from '../lib/pipoActions.mjs'
import {pendingReminder,completeReminder,reminderReply,reminderPermissionKey} from '../lib/pipoAdvanced.mjs'
import {PipoScanShortcut} from './SmartScan'
import {useEffect,useRef,useState} from 'react'
import {useVisibleMotion} from '../hooks/useVisibleMotion'
import {useAndroidBack} from '../lib/useAndroidBack'
import {Link,useNavigate,useLocation} from 'react-router-dom'
import {ArrowLeft,Wallet,ChartPie,Bell,ArrowLeftRight,Lock,Mic,Send,Square,Copy,EllipsisVertical,RotateCcw,Zap,CheckCircle2,ArrowUpRight,ArrowDownLeft,X} from 'lucide-react'
import {useAuth} from '../context/AuthContext'
import {useSessionAccess} from './SessionGate'
import {supabase} from '../lib/supabase'
import {Capacitor} from '@capacitor/core'
import {pipoEndpoint,PIPO_CLOUD_BUILD,requestPipo,GLACIO_PRODUCTION_URL,preparePipoCloudMessages} from '../lib/pipoCloud.mjs'
import {greetingFor,currentDisplayName} from '../lib/pipoGreeting.mjs'
import {openHistory,olderHistory,saveTurn,resetHistory,flattenTurns} from '../lib/pipoHistory'



import {PipoAvatar} from './PipoAvatar'
export {PipoAvatar} from './PipoAvatar'
const native=Capacitor.isNativePlatform()
const local=import.meta.env.DEV&&!native&&['localhost','127.0.0.1'].includes(window.location.hostname)
const endpoint=pipoEndpoint({native,configured:import.meta.env.VITE_PIPO_API_URL||GLACIO_PRODUCTION_URL})
const cloudMode=local?'local':endpoint?'cloud':'actions'
const cloudNote=cloudMode==='local'?'Motor local de desarrollo.':cloudMode==='cloud'?'PIPO Cloud · Consultas verificadas y registros con tus permisos. Conversación libre con IA en pruebas.':'Registro inteligente disponible. Las consultas remotas aún no están configuradas.'
const phrases=['Poniendo mis aletas a trabajar…','Preparando mi respuesta…','Un momento…']
const animationDurations={wave:1080,success:1050,celebration:1800,warning:1380,analyzing:1800,idle:2600,error:1450,goodbye:1280}
function cleanContext(text){return text.replace(/\s*\(Dentro de mi mundo ficticio\.\)/gi,'').trim()}
function responseMood(question='',answer=''){
 if(/^¡Listo! (?:Se guardó|Actualicé|Archivé|Cerré|Creé el límite|Guardé el recordatorio|Cambié la categoría)/i.test(answer))return 'success'
 const q=question.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 if(/¡Choca esa aleta!/i.test(answer)&&/^\s*¡?hola/i.test(answer))return 'wave'
 if(/\b(no puedo pagar|no tengo dinero|no me alcanza|no alcanza|no ahorro|no estoy ahorrando|no logro ahorrar|muchas deudas)\b/.test(q))return 'warning'
 if(/\b(logre|consegui|complete|alcance)\b/.test(q)&&/\b(meta|ahorrar|ahorro|ahorrado)\b/.test(q))return 'celebration'
 if(/\b(cuanto|calcula|analiza|presupuesto|proyeccion|finanzas|gasto|gaste|gastos|ingresos|cuentas|tarjetas|metas|mes pasado)\b/.test(q))return 'analyzing'
 return 'idle'
}
function ReplyMascot({mood='idle',play=false,motionAllowed=false}){
 const [moving,setMoving]=useState(false)
 useEffect(()=>{if(!play){setMoving(false);return}setMoving(true);const t=setTimeout(()=>setMoving(false),animationDurations[mood]||2600);return()=>clearTimeout(t)},[play,mood])
 const base=`/glacio/pipo/animations/pipo-${mood}`
 return <picture className="mf-reply-mascot"><source media="(prefers-reduced-motion: reduce)" srcSet={`${base}-poster.webp`}/><img src={`${base}${moving&&motionAllowed?'':'-poster'}.webp`} alt="" width="58" height="58" loading={play?"eager":"lazy"} decoding="async"/></picture>
}
function IntroMascot({motionAllowed}){
 const [stage,setStage]=useState('welcome')
 useEffect(()=>{if(stage==='still')return;const t=setTimeout(()=>setStage(stage==='welcome'?'idle':'still'),stage==='welcome'?1380:animationDurations.idle);return()=>clearTimeout(t)},[stage])
 const mood=stage==='welcome'?'welcome':'idle'
 const animated=motionAllowed&&stage!=='still'
 return <picture><source media="(prefers-reduced-motion: reduce)" srcSet={`/glacio/pipo/animations/pipo-${mood}-poster.webp`}/><img className="glacio-pipo-welcome" src={`/glacio/pipo/animations/pipo-${mood}${animated?'':'-poster'}.webp`} alt="" decoding="async"/></picture>
}
export default function PipoPanel({onClose}){
 const {user}=useAuth();const {locked}=useSessionAccess();const navigate=useNavigate();const location=useLocation()
 const [initialRequest]=useState(()=>({draft:typeof location.state?.pipoDraft==='string'?location.state.pipoDraft.slice(0,2000):'',auto:location.state?.pipoAutoSend===true}));
 useEffect(()=>{if(location.state?.pipoAutoSend)navigate(location.pathname,{replace:true,state:null})},[location.state,location.pathname,navigate])
 return <Chat key={`${user?.id||'guest'}:${locked}`} initialDraft={initialRequest.draft} autoSend={initialRequest.auto} owner={locked?null:user?.id} enabled={!!user&&!locked} onClose={onClose||(()=>navigate('/'))}/>
}
function Chat({onClose,owner,enabled,initialDraft,autoSend}){
 const motionAllowed=useVisibleMotion()
 const pendingAuto=useRef(autoSend?initialDraft.trim():'')
 const [memoryOpen,setMemoryOpen]=useState(false),[activityOpen,setActivityOpen]=useState(false)
 const menuRef=useRef(null),menuTrigger=useRef(null),composeRef=useRef(null),bottom=useRef(null),flight=useRef(null),bodyRef=useRef(null),preserve=useRef(null),alive=useRef(false),dialogRef=useRef(null),syncing=useRef(false)
 const [revision,setRevision]=useState(null),[oldest,setOldest]=useState(null),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[menu,setMenu]=useState(false)
 const [clarification,setClarification]=useState(null)
 const [autoReminders,setAutoReminders]=useState(()=>{try{return !!owner&&localStorage.getItem(reminderPermissionKey(owner))==='1'}catch{return false}})
 function toggleAutoReminders(){if(!owner)return;try{const next=!autoReminders;localStorage.setItem(reminderPermissionKey(owner),next?'1':'0');setAutoReminders(next)}catch{setError('No se pudo guardar la preferencia.')}}
 const [rapidEnabled,setRapidEnabled]=useState(()=>{try{return localStorage.getItem(`glacio:pipo:rapid:${owner}`)==='1'}catch{return false}})
 function toggleRapid(){const next=!rapidEnabled;try{localStorage.setItem(`glacio:pipo:rapid:${owner}`,next?'1':'0');setRapidEnabled(next)}catch{setError('No se pudo guardar la preferencia.')}}
 useEffect(()=>{if(!menu)return;const outside=e=>{if(!menuRef.current?.contains(e.target))setMenu(false)};const key=e=>{if(e.key==='Escape'){e.preventDefault();setMenu(false);menuTrigger.current?.focus({preventScroll:true})}};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)}},[menu])
 const [historyError,setHistoryError]=useState(''),[action,setAction]=useState(null),[actionNotice,setActionNotice]=useState('')
 function focusComposer(){if(window.matchMedia('(pointer: fine)').matches)requestAnimationFrame(()=>{const el=composeRef.current;if(el&&!el.disabled&&(document.activeElement===document.body||document.activeElement===el||document.activeElement?.closest('.mf-pipo-compose')))el.focus({preventScroll:true})})}
 async function actionSaved(data){const a=action;if(!a)return;let answer=actionReceipt(a,data)+(a.replacedReminder?'\n\nDescarté el recordatorio anterior que estaba pendiente de completar.':'');try{recordActivity(localStorage,owner,a,data,answer)}catch{answer+=' No pude guardar una copia en la actividad de este dispositivo.'}setActionNotice(answer);try{const r=await saveTurn(revision,a.id,a.question,answer);if(!alive.current)return;const at=new Date().toISOString();setRevision(r);setOldest(v=>v??r);setLatestReply(messages.length+1);setMessages(m=>[...m,{role:'user',content:a.question,created_at:at},{role:'assistant',content:answer,created_at:at}]);setActionNotice('')}catch{if(alive.current){setActionNotice(answer+' No se confirmó el guardado del mensaje en el historial. No repitas la operación.');setRevision(null);setHistoryError('Actualiza el historial antes de continuar.')}}finally{if(alive.current){setAction(null);focusComposer()}}}
 async function refresh(quiet=false){if(syncing.current||flight.current||action||clarification)return;syncing.current=true;setLoading(true);if(!quiet)setHistoryError('');try{const h=await openHistory(owner);if(!alive.current)return;if(!quiet||historyError||h.revision!==revision){setHistoryError('');setLatestReply(null);setMessages(flattenTurns(h.turns));setRevision(h.revision);setOldest(h.turns[0]?.turn_no??null);setMore(h.more)}}catch{if(alive.current){setRevision(null);setHistoryError('No se pudo cargar el historial. Comprueba la conexión y la migración SQL.')}}finally{syncing.current=false;if(alive.current)setLoading(false)}}
 useEffect(()=>{alive.current=true;if(owner)refresh();else setLoading(false);return()=>{alive.current=false}},[owner])
 async function loadOlder(){if(loading||busy||confirm||syncing.current||clarification||!more)return;setLoading(true);try{const h=await olderHistory(owner,oldest,revision);if(!alive.current)return;preserve.current=bodyRef.current?{height:bodyRef.current.scrollHeight,top:bodyRef.current.scrollTop}:null;setMessages(m=>[...flattenTurns(h.turns),...m]);setOldest(h.turns[0]?.turn_no??oldest);setMore(h.more)}catch{setError('No se pudieron cargar mensajes antiguos.')}finally{setLoading(false)}}
 async function restart(){if(loading||busy||syncing.current||revision===null)return;setLoading(true);try{const r=await resetHistory(revision);if(!alive.current)return;setRevision(r);setMessages([]);setMore(false);setOldest(null);setDraft('');setError('');setActionNotice('');setClarification(null);setCopied(-1);setLatestReply(null);setConfirm(false)}catch{setConfirm(false);await refresh();setError('No se confirmó el reinicio. Revisa el historial actualizado.')}finally{setLoading(false)}}
 const [wave,setWave]=useState(false),[latestReply,setLatestReply]=useState(null)
 const [confirm,setConfirm]=useState(false),[copied,setCopied]=useState(-1)
 useEffect(()=>{if(confirm){if(!dialogRef.current?.open)dialogRef.current?.showModal()}else if(dialogRef.current?.open)dialogRef.current.close()},[confirm])
 const [messages,setMessages]=useState([]),[draft,setDraft]=useState(initialDraft||''),[busy,setBusy]=useState(false),[partial,setPartial]=useState(''),[error,setError]=useState(''),[phrase,setPhrase]=useState(0)
 useAndroidBack(menu,()=>{setMenu(false);return true},20)
 useAndroidBack(!!draft.trim()||busy||!!action||!!clarification,(resume)=>{if(busy||syncing.current)return true;void confirmDiscard('Se perderá lo que no hayas enviado o confirmado en PIPO.').then(ok=>{if(ok)resume?.()});return true},0)
 useEffect(()=>()=>flight.current?.abort(),[])
 useEffect(()=>{if(!owner||busy||loading||confirm||action||memoryOpen||clarification)return;const sync=()=>{if(document.visibilityState==='visible')refresh(true)};window.addEventListener('focus',sync);document.addEventListener('visibilitychange',sync);return()=>{window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync)}},[owner,busy,loading,confirm,revision,action,memoryOpen,clarification])
 useEffect(()=>{if(preserve.current&&bodyRef.current){const p=preserve.current;bodyRef.current.scrollTop=p.top+bodyRef.current.scrollHeight-p.height;preserve.current=null}else if(bodyRef.current)bodyRef.current.scrollTop=bodyRef.current.scrollHeight},[messages,partial,busy,error,action,actionNotice,clarification])
 useEffect(()=>{if(!busy)return;const timer=setInterval(()=>setPhrase(n=>(n+1)%phrases.length),3000);return()=>clearInterval(timer)},[busy])
 useEffect(()=>{if(!pendingAuto.current||!enabled||loading||revision===null||syncing.current||busy||action||confirm||memoryOpen||historyError)return;const text=pendingAuto.current;pendingAuto.current='';if(draft.trim()===text)void send(null,text)},[enabled,loading,revision,busy,action,confirm,memoryOpen,historyError,draft])
 async function saveClarificationTurn(question,answer,next){
  if(syncing.current||flight.current||revision===null||!owner)return false
  syncing.current=true;setLoading(true);setError('');setActionNotice('')
  try{
   const {data:{session}}=await supabase.auth.getSession();if(!alive.current||session?.user?.id!==owner)throw Error('La sesión cambió.')
   const r=await saveTurn(revision,crypto.randomUUID(),question,answer);if(!alive.current)return false
   const at=new Date().toISOString();setRevision(r);setOldest(v=>v??r);setLatestReply(messages.length+1);setMessages(m=>[...m,{role:'user',content:question,created_at:at},{role:'assistant',content:answer,created_at:at}]);setClarification(next);setDraft('');return true
  }catch{if(alive.current){setClarification(null);setRevision(null);setHistoryError('No se confirmó el guardado del mensaje. Actualiza el historial antes de continuar.')}return false}
  finally{syncing.current=false;if(alive.current){setLoading(false);focusComposer()}}
 }
 async function cancelClarification(question='Cancelar recordatorio'){if(!clarification||loading)return;await saveClarificationTurn(question,'De acuerdo, descarté el recordatorio. No guardé ningún aviso.',null)}
 async function send(e,explicit){
  e?.preventDefault();let content=(explicit??draft).trim();let replacedReminder=false;if(!enabled||!content||flight.current||confirm||loading||syncing.current||revision===null||action||memoryOpen||activityOpen)return
  if(clarification){
   if(/^(cancelar|cancela|olvídalo|olvidalo|cancelar recordatorio|cancela el recordatorio)[.!]?$/iu.test(content)){await cancelClarification(content);return}
   const today=limaToday();const replacement=content.match(/^(?:olvida|cancela|descarta) (?:lo de|el recordatorio de) [^,;.!]+[,;]\s*(.+)$/iu);if(replacement&&(parseAction(replacement[1])||pendingReminder(replacement[1],today)))content=replacement[1];const newOperation=!!(parseAction(content)||pendingReminder(content,today));const resolved=newOperation?null:completeReminder(clarification.request,content,today,clarification.amount)
   if(resolved){setAction({...resolved,id:crypto.randomUUID(),question:content});setClarification(null);setDraft('');setError('');setActionNotice('');return}
   // A different explicit operation ends the pending one rather than combining writes.
   if(newOperation){replacedReminder=true;setClarification(null);setActionNotice('Descarté el recordatorio anterior sin guardarlo.')}
   else {
    const reply=reminderReply(content,today),amount=reply?.amount??clarification.amount
    const answer=reply?.amount!=null?`Entendido, S/ ${Number(amount).toFixed(2)}. ¿Qué día quieres que te avise?`:'No pude identificar una fecha exacta. ¿Qué día será? Puedes decirme «el 3 de diciembre», «este viernes» o «mañana». Si quieres, incluye el monto.'
    await saveClarificationTurn(content,answer,{...clarification,amount});return
   }
  }
  const command=parseMemory(content);if(command){setLoading(true);setError('');try{const m=await readMemory(owner);if(!m.enabled)throw Error('Activa Memoria de PIPO desde el menú de tres puntos.');const category=resolveMemoryCategory(command,m.categories);if(!category)throw Error('No encontré una categoría de gasto activa e inequívoca con ese nombre.');await learnMemory(revision,crypto.randomUUID(),command,category,content);const verified=await readMemory(owner);if(!verified.rules.some(r=>r.term===command.term&&String(r.category_id)===String(category)))throw Error('No pude verificar la regla guardada. Revisa Memoria de PIPO.');setDraft('');await refresh()}catch(e){setError(e.message||'No se confirmó la regla.')}finally{setLoading(false);focusComposer()}return}
  const memoryRead=memoryQuestion(content);if(memoryRead){try{const data=await readMemory(owner);await saveClarificationTurn(content,memoryAnswer(content,data),null)}catch{setError('No pude consultar las reglas guardadas. Inténtalo otra vez.')}return}
  const proposed=parseAction(content)||contextualBudgetAction(content,messages);if(proposed){setAction({...proposed,id:crypto.randomUUID(),question:content,replacedReminder});if(!replacedReminder)setActionNotice('');setDraft('');setError('');return}
  const incomplete=pendingReminder(content,limaToday());if(incomplete){await saveClarificationTurn(content,(replacedReminder?'Descarté el recordatorio anterior. ':'')+'¡Claro! ¿Para qué día quieres el recordatorio?',{request:incomplete,amount:null});return}
  const ctrl=new AbortController();ctrl.question=content;flight.current=ctrl;setBusy(true);setWave(false);setError('');setPartial('');setDraft('');setPhrase(0);setActionNotice('');focusComposer()
  let history=messages.slice(-8).map(({role,content})=>({
   role,
   content:cleanContext(content).slice(0,2000)
  }))

  // Keep full context only for the local development engine.
  // PIPO Cloud does not need previous assistant answers.
  if(!local){
   history=preparePipoCloudMessages(history)
  }

  while(
   history.reduce((n,m)=>n+m.content.length,content.length)>6000
   &&history.length
  ){
   history=history.slice(2)
  }
  const next=[...history,{role:'user',content}];let answer='',done=false,truncated=false
  try{
   const {data:{session}}=await supabase.auth.getSession();if(session?.user?.id!==owner||ctrl.signal.aborted)throw Error('Sesión no disponible.')
   let directGreeting=null
   if(greetingFor(content,'')){
    // Fetch the current authenticated user for each new greeting, including edits on another device.
    const {data,error}=await supabase.auth.getUser()
    if(ctrl.signal.aborted||!alive.current||(!error&&data?.user?.id!==owner))throw Error('La sesión cambió.')
    directGreeting=greetingFor(content,error?'':currentDisplayName(data.user))
   }
   if(directGreeting){answer=directGreeting;done=true;setWave(true);setPartial(answer)}else{
   if(!endpoint)throw Error('Puedo preparar registros desde este chat. Las consultas financieras requieren configurar el servidor de Glacio.')
   const response=await requestPipo(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({messages:next}),signal:ctrl.signal})
   const reader=response.body.getReader(),decoder=new TextDecoder();let pending='',shown=0
   const reveal=()=>{if(ctrl.structured)return;const chars=Array.from(answer);shown=Math.min(chars.length,shown+Math.max(1,Math.ceil((chars.length-shown)/18)));setPartial(chars.slice(0,shown).join(''))}
   const timer=setInterval(reveal,12)
   function consume(line){if(!line.trim())return;const item=JSON.parse(line);if(item.error)throw Error(item.error);if(item.structured){ctrl.structured=true;setPartial('')}if(typeof item.text==='string'){answer+=item.text;if(item.wave)setWave(true)}if(item.done){done=true;truncated=item.truncated}}
   try{while(true){const {value,done:end}=await reader.read();if(end)break;pending+=decoder.decode(value,{stream:true});let i;while((i=pending.indexOf('\n'))!==-1){consume(pending.slice(0,i));pending=pending.slice(i+1)}}pending+=decoder.decode();consume(pending)}finally{clearInterval(timer);reader.releaseLock()}
   while(!ctrl.structured&&shown<Array.from(answer).length&&!ctrl.signal.aborted){reveal();await new Promise(r=>setTimeout(r,12))}
   }
   if(!done||!answer.trim())throw Error('La respuesta no se completó.')
   if(!ctrl.signal.aborted){const request=crypto.randomUUID();ctrl.saving=true;let r;try{r=await saveTurn(revision,request,content,answer)}catch{flight.current=null;await refresh();throw Error('No se confirmó el guardado. Revisa el historial antes de reenviar.')}if(!alive.current)return;const at=new Date().toISOString();setRevision(r);setOldest(v=>v??r);setLatestReply(messages.length+1);setMessages([...messages,{role:'user',content,created_at:at},{role:'assistant',content:answer,created_at:at}]);if(truncated)setError('La respuesta alcanzó el límite de longitud.')}
  }catch(err){if(!ctrl.signal.aborted)setDraft(old=>old||content);setError(ctrl.signal.aborted?'Respuesta cancelada.':err.message||'No se pudo conectar con PIPO.')}
  finally{ctrl.abort();if(flight.current===ctrl||!flight.current){flight.current=null;setBusy(false);setWave(false);setPartial('');focusComposer()}}
 }
 return <section className="mf-pipo-dialog mf-pipo-page" data-pipo-build={PIPO_CLOUD_BUILD} aria-labelledby="mf-pipo-title"><div className="mf-pipo-shell"><header className="mf-pipo-head"><button type="button" onClick={onClose} aria-label="Volver"><ArrowLeft size={22}/></button><PipoAvatar/><div><h2 id="mf-pipo-title">PIPO</h2><small>Asistente financiero de Glacio</small></div>{owner&&<div className="mf-history-options" ref={menuRef}><button ref={menuTrigger} type="button" className="mf-pipo-reset" aria-label="Opciones de conversación" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}><EllipsisVertical size={20}/></button>{menu&&<div className="mf-history-menu"><div className="mf-menu-title">Preferencias de PIPO<small>Automatización y memoria</small></div><button type="button" className="mf-rapid-toggle" disabled={busy||!!action} onClick={toggleRapid} role="switch" aria-checked={rapidEnabled}><Zap size={18}/><span>Registro rápido<small>{rapidEnabled?'Activado':'Desactivado'}</small></span><span className="mf-rapid-switch" aria-hidden="true" data-active={rapidEnabled}><i/></span></button><small>Solo gastos completos con autorización explícita. Preferencia de este dispositivo.</small><hr/><button type="button" className="mf-rapid-toggle" disabled={busy||!!action||!!clarification} onClick={toggleAutoReminders} role="switch" aria-checked={autoReminders}><Bell size={18}/><span>Recordatorios automáticos<small>{autoReminders?'Activados':'Desactivados'}</small></span><span className="mf-rapid-switch" aria-hidden="true" data-active={autoReminders}><i/></span></button><small>Guarda recordatorios completos que solicites, sin otra confirmación. Solo en este dispositivo. No realiza pagos.</small><hr/><button type="button" disabled={busy||loading||!!action||!!clarification||revision===null} onClick={()=>{setMenu(false);setMemoryOpen(true)}}>Memoria de PIPO</button><button type="button" disabled={busy||loading||!!action||!!clarification} onClick={()=>{setMenu(false);setActivityOpen(true)}}>Actividad de PIPO</button><button type="button" className="mf-menu-reset" disabled={busy||loading||confirm||revision===null||!!action||!!clarification} onClick={()=>{setMenu(false);setConfirm(true)}}><RotateCcw size={16}/> Reiniciar conversación</button></div>}</div>}</header><div ref={bodyRef} className="mf-pipo-body" aria-label="Conversación">{loading&&!messages.length&&<p role="status" className="mf-pipo-dev-note">Cargando conversación…</p>}{historyError&&<div role="alert" className="mf-chat-error">{historyError} <button type="button" onClick={()=>refresh()}>Reintentar</button></div>}{more&&<button type="button" className="mf-history-older" disabled={loading||busy||!!action||!!clarification} onClick={loadOlder}>Ver mensajes anteriores</button>}{!loading&&!historyError&&!messages.length&&!busy&&!action&&<div className="mf-pipo-intro"><IntroMascot motionAllowed={motionAllowed}/><h2>¡Choca esa aleta!</h2><p>¿Qué hacemos hoy?</p></div>}{!enabled&&<div className="mf-pipo-message"><strong>Chat no disponible</strong><p>Inicia sesión y desbloquea Glacio para conversar con PIPO.</p></div>}{enabled&&!messages.length&&!busy&&!action&&<p className="mf-pipo-dev-note">{cloudNote} El historial se guarda en Supabase. PIPO prepara cambios que tú confirmas.</p>}{!loading&&!historyError&&!messages.length&&!busy&&!action&&<div className="mf-pipo-shortcuts">{[['/historial','Movimientos',ArrowLeftRight],['/mi-dinero','Analizar dinero',ChartPie],['/cuentas','Mis cuentas',Wallet],['/recordatorios?tab=aprobaciones','Revisar avisos',Bell]].map(([to,label,Icon])=><Link key={to} to={to} onClick={onClose}><Icon size={18}/>{label}</Link>)}</div>}{messages.map((m,i)=><div key={i} className="mf-history-entry">{m.role==='user'&&(i===0||day(m.created_at)!==day(messages[i-1]?.created_at))&&<div className="mf-history-date">{day(m.created_at)}</div>}<div className={`mf-chat-bubble ${m.role==='user'?'mf-chat-user':'mf-chat-assistant'}`}>{m.role==='user'?m.content:<><ReplyMascot motionAllowed={motionAllowed} key={`${m.created_at}-${i}`} mood={responseMood(messages[i-1]?.content,m.content)} play={latestReply===i}/>{parseInsights(cleanContext(m.content))?<PipoInsights value={cleanContext(m.content)}/>:<SavedMovementReceipt value={cleanContext(m.content)}/>}<div className="mf-chat-actions"><button type="button" aria-label="Copiar respuesta" title="Copiar respuesta" onClick={async()=>{try{await navigator.clipboard.writeText(cleanContext(m.content));setCopied(i)}catch{setError('No se pudo copiar.')}}}><Copy size={15}/>{copied===i?'Copiado':''}</button></div></>}</div></div>)}{busy&&<><div className="mf-chat-bubble mf-chat-user">{flight.current?.question||'Consulta en curso'}</div><div className="mf-chat-bubble mf-chat-assistant" aria-live="off">{!partial&&!wave&&<picture><source media="(prefers-reduced-motion: reduce)" srcSet="/glacio/pipo/animations/pipo-thinking-poster.webp"/><img className="glacio-pipo-thinking" src={motionAllowed?"/glacio/pipo/animations/pipo-thinking.webp":"/glacio/pipo/animations/pipo-thinking-poster.webp"} alt=""/></picture>}{(wave||partial)&&<ReplyMascot motionAllowed={motionAllowed} mood={wave?'wave':responseMood(flight.current?.question,partial)} play={false}/>}{partial?<RichText value={cleanContext(partial)}/>:phrases[phrase]}</div></>}{clarification&&<div className="mf-chat-bubble mf-chat-assistant mf-pipo-clarify"><button type="button" disabled={loading} onClick={()=>void cancelClarification()}><X size={14}/> Cancelar recordatorio</button></div>}{action&&<><div className="mf-chat-bubble mf-chat-user">{action.question}</div><div className="mf-chat-bubble mf-chat-assistant"><ReplyMascot motionAllowed={motionAllowed} mood="analyzing" play={true}/><PipoActionCard key={action.id} action={action} owner={owner} rapidEnabled={rapidEnabled} autoReminders={autoReminders} onSaved={actionSaved} onCancel={()=>{setAction(null);setActionNotice('Registro descartado. Si hubo un intento de guardado, verifica tus datos en Glacio.');focusComposer()}}/></div></>}{actionNotice&&<p role="status" className="mf-action-notice">{actionNotice}</p>}{error&&<p className="mf-chat-error" role="alert">{error}</p>}<dialog ref={dialogRef} className="mf-chat-confirm mf-reset-dialog" aria-labelledby="pipo-reset-title" onCancel={e=>{e.preventDefault();if(!loading)setConfirm(false)}}><RotateCcw size={26}/><strong id="pipo-reset-title">¿Comenzamos desde cero?</strong><p>Se borrará todo el historial y las reglas aprendidas por PIPO. Ya no tendrá el contexto de lo que conversaron. Tus cuentas, movimientos, presupuestos y metas permanecerán intactos. Esta acción no se puede deshacer.</p><div><button type="button" autoFocus disabled={loading} onClick={()=>setConfirm(false)}>Seguir conversando</button><button type="button" disabled={loading} onClick={restart}>Reiniciar conversación</button></div></dialog>{activityOpen&&<PipoActivityDialog owner={owner} onClose={()=>setActivityOpen(false)}/>}{memoryOpen&&<PipoMemoryDialog owner={owner} onClose={()=>setMemoryOpen(false)} onChanged={()=>refresh()}/>}<div ref={bottom}/></div><footer className="mf-pipo-compose"><form onSubmit={send} className="mf-pipo-input"><PipoScanShortcut/><input ref={composeRef} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} disabled={!enabled||confirm||revision===null} placeholder={enabled?'Pregúntale a PIPO…':'Inicia sesión para conversar'} aria-label="Mensaje para PIPO"/><button type="button" disabled title="Voz próximamente" aria-label="Voz próximamente"><Mic size={20}/></button>{busy?<button type="button" className="mf-chat-stop" onMouseDown={e=>e.preventDefault()} onClick={()=>{if(!flight.current?.saving)flight.current?.abort()}} aria-label="Detener respuesta"><Square size={16} fill="currentColor"/></button>:<button type="submit" onMouseDown={e=>e.preventDefault()} className="mf-chat-send" disabled={!enabled||!draft.trim()||confirm||loading||revision===null||!!action} aria-label="Enviar"><Send size={20}/></button>}</form><small><Lock size={12}/> {enabled?'Historial guardado · Acciones según tus permisos':'Chat protegido por tu sesión'}</small></footer></div></section>
}

function SavedMovementReceipt({value}){
 const match=value.match(/^¡Listo! Se guardó tu (gasto|ingreso)\.\n\n\*\*([^*\n]+)\*\* · \*\*([+−]S\/ \d+\.\d{2})\*\*\n\n(\d{4}-\d{2}-\d{2}) · Registro en Glacio\. No se ha realizado ninguna operación bancaria\.(?:\n\nCategoría: ([^\n]+)\nCuenta: ([^\n]+))?$/)
 if(!match)return <RichText value={value}/>
 const [,kind,description,amount,date,category,account]=match,Icon=kind==='gasto'?ArrowUpRight:ArrowDownLeft
 return <div className="mf-receipt"><p>¡Listo! Guardé tu {kind}.</p><div className="mf-receipt-card"><div className="mf-receipt-main"><span className={'mf-receipt-icon '+kind}><Icon size={22}/></span><div><strong>{description}</strong><small>{day(date+'T12:00:00Z')}</small>{(category||account)&&<div className="mf-receipt-tags">{category&&<span>{category}</span>}{account&&<span>{account}</span>}</div>}</div><strong className={'mf-receipt-amount '+kind}>{amount}</strong></div><div className="mf-receipt-foot"><CheckCircle2 size={16}/><span>Registro en el historial</span><Link to="/historial">Ver movimientos</Link></div><small>Registro en Glacio, no una operación bancaria.</small></div></div>
}
function day(value){return value?new Intl.DateTimeFormat('es-PE',{dateStyle:'long',timeZone:'America/Lima'}).format(new Date(value)):''}
// Render a safe subset of Markdown as React text nodes (never raw HTML).
function inline(text){return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part,i)=>part.startsWith('**')&&part.endsWith('**')&&part.length>4?<strong key={i}>{part.slice(2,-2)}</strong>:part.startsWith('`')&&part.endsWith('`')&&part.length>2?<code key={i}>{part.slice(1,-1)}</code>:part)}
function RichText({value}){const blocks=[];let paragraph=[],items=[],kind='';function flushP(){if(paragraph.length){blocks.push(<p key={blocks.length}>{inline(paragraph.join(' '))}</p>);paragraph=[]}}function flushList(){if(items.length){const Tag=kind==='ol'?'ol':'ul';blocks.push(<Tag key={blocks.length}>{items.map((line,i)=><li key={i}>{inline(line)}</li>)}</Tag>);items=[];kind=''}}for(const line of value.split(/\r?\n/)){const t=line.trim();const list=t.match(/^([-*•]|\d+[.)])\s+(.+)$/);if(!t){flushP();flushList()}else if(list){flushP();const k=/^\d/.test(list[1])?'ol':'ul';if(kind!==k)flushList();kind=k;items.push(list[2])}else if(/^#{1,6}\s/.test(t)){flushP();flushList();blocks.push(<h3 key={blocks.length}>{inline(t.replace(/^#{1,6}\s+/,''))}</h3>)}else{flushList();paragraph.push(t)}}flushP();flushList();return <div className="mf-rich-text">{blocks}</div>}
