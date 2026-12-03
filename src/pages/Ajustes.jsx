import { BiometricSettings } from '../components/SessionGate'
import PremiumHeading from '../components/PremiumHeading'
import AjustesPortal from '../components/AjustesPortal'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserRound, SunMoon, Smartphone, ShieldCheck, Bell, ChartPie, CreditCard, Tags, Target, CalendarClock, Download, LogOut, ChevronRight, X, Info, Lock, FileDown, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useMode } from '../context/ModeContext'
import { supabase } from '../lib/supabase'
import InstallPwaButton from '../components/InstallPwaButton'
import CategoriasModal from '../components/CategoriasModal'
import PushConfiguracion from '../components/PushConfiguracion'
import BankDiagnostic from '../components/BankDiagnostic'
import './ajustes-v2.css'

const defaults = { aprobaciones: true, recordatorios: true, presupuesto: true, metas: true, resumen: false, consejos: false, hora: '21:00' }
const preferencias = [['aprobaciones','Movimientos por aprobar'],['recordatorios','Recordatorios de pagos'],['presupuesto','Alertas de presupuesto'],['metas','Metas de ahorro'],['resumen','Resumen del día'],['consejos','Consejos de PIPO']]
function readPrefs(uid) { try { return {...defaults,...JSON.parse(localStorage.getItem(`mf-avisos-preferencias:${uid}`)||'{}')} } catch { return {...defaults} } }
function Group({ title, children }) { return <section className="av2-group"><h2>{title}</h2><div className="av2-panel">{children}</div></section> }
function Row({ icon: Icon, color='#168563', title, detail, to, onClick, danger=false, children }) {
 const body=<><span className="av2-icon" style={{color,backgroundColor:color.startsWith('var(')?'var(--gl-tint)':color+'19'}}><Icon size={18}/></span><span className={danger?'av2-danger':'av2-label'}>{title}</span>{detail&&<span className="av2-detail">{detail}</span>}{children||<ChevronRight size={16} className="av2-chevron"/>}</>
 if(to)return <Link className="av2-row" to={to}>{body}</Link>
 if(onClick)return <button type="button" className="av2-row" onClick={onClick}>{body}</button>
 return <div className="av2-row">{body}</div>
}
export default function Ajustes(){
 const {user,signOut}=useAuth(); const {mode,toggleMode}=useMode(); const {theme,changeTheme,palette,changePalette}=useTheme(); const navigate=useNavigate()
 const [modal,setModal]=useState(null); const [name,setName]=useState(''); const [password,setPassword]=useState(''); const [confirm,setConfirm]=useState(''); const [current,setCurrent]=useState(''); const [prefs,setPrefs]=useState(defaults); const [error,setError]=useState(''); const [notice,setNotice]=useState(''); const [busy,setBusy]=useState(false)
 const nombre=user?.user_metadata?.display_name||user?.user_metadata?.full_name||'Mi cuenta'; const lite=mode==='lite'; const android=import.meta.env.VITE_ANDROID_DOWNLOAD_URL
 async function open(type){setError('');setName(nombre==='Mi cuenta'?'':nombre);setPassword('');setConfirm('');setCurrent('');setPrefs(readPrefs(user?.id));setModal(type);if(type==='avisos'){const {data,error}=await supabase.from('notification_preferences').select('aprobaciones,recordatorios,presupuesto,metas,resumen,consejos,hora').eq('user_id',user.id).maybeSingle();if(error)setError(error.message);else if(data)setPrefs({...data,hora:data.hora.slice(0,5)})}}
 function close(){if(!busy){setModal(null);setError('');setPassword('');setConfirm('');setCurrent('')}}
 async function save(e){e.preventDefault();if(busy||!['perfil','password','avisos','salir'].includes(modal))return;setError('');setBusy(true);try{
  if(modal==='perfil'){const n=name.trim();if(!n||n.length>60)throw new Error('Escribe un nombre de 1 a 60 caracteres.');const r=await supabase.auth.updateUser({data:{display_name:n}});if(r.error)throw r.error;setNotice('Perfil actualizado.')}
  if(modal==='password'){if(password.length<8||password!==confirm)throw new Error('Usa al menos 8 caracteres y confirma la misma contraseña.');const verify=await supabase.auth.signInWithPassword({email:user.email,password:current});if(verify.error)throw new Error('No pudimos verificar tu contraseña actual.');const r=await supabase.auth.updateUser({password});if(r.error)throw r.error;setNotice('Contraseña actualizada.')}
  if(modal==='avisos'){const {error}=await supabase.from('notification_preferences').upsert({user_id:user.id,...prefs},{onConflict:'user_id'});if(error)throw error;localStorage.setItem(`mf-avisos-preferencias:${user.id}`,JSON.stringify(prefs));setNotice('Preferencias guardadas en tu cuenta.')}
  if(modal==='salir'){const r=await signOut();if(r?.error)throw r.error;navigate('/login',{replace:true})}
  setModal(null);setCurrent('');setPassword('');setConfirm('')
 }catch(err){setError(err.message||'No se pudo guardar.')}finally{setBusy(false)}}
 if(modal==='futuro')return <BankDiagnostic onClose={close}/>
 return <div className="av2">
 <header className="av2-hero"><div className="av2-heading"><PremiumHeading settings>Ajustes</PremiumHeading></div><button type="button" className="av2-profile" onClick={()=>open('perfil')}><span className="av2-avatar">{nombre.slice(0,1).toUpperCase()}</span><span className="av2-profile-text"><strong>{nombre}</strong><small>{user?.email}</small></span><ChevronRight size={19}/></button></header>
 {notice&&<div role="status" className="av2-notice">{notice}<button type="button" aria-label="Cerrar mensaje" onClick={()=>setNotice('')}><X size={16}/></button></div>}
 <div className="av2-grid"><div className="av2-column">
 <Group title="Preferencias"><Row icon={SunMoon} color="#8153C7" title="Apariencia"><select aria-label="Apariencia" value={theme} onChange={e=>changeTheme(e.target.value)}><option value="system">Sistema</option><option value="light">Claro</option><option value="dark">Oscuro</option></select></Row><Row icon={Sparkles} color="var(--gl-accent)" title="Tema de color"><select aria-label="Tema de color" value={palette} onChange={e=>changePalette(e.target.value)}><option value="arctic">Arctic · Celeste</option><option value="aurora">Aurora · Violeta</option><option value="obsidian">Obsidian · Esmeralda</option></select></Row><div className="gl-palette-options" role="group" aria-label="Vista previa de temas">{[['arctic','Arctic','#72D8F5'],['aurora','Aurora','#B9A3FF'],['obsidian','Obsidian','#64DFC0']].map(([value,label,color])=><button type="button" key={value} aria-pressed={palette===value} onClick={()=>changePalette(value)}><span style={{background:color}}/><small>{label}</small></button>)}</div><Row icon={Smartphone} color="#3976C9" title="Modo de uso"><select aria-label="Modo de uso" value={mode} onChange={e=>{if(e.target.value!==mode){toggleMode();navigate('/')}}}><option value="estandar">Estándar</option><option value="lite">Express</option></select></Row></Group>
 <Group title="Mi cuenta"><Row icon={UserRound} color="#64748B" title="Editar perfil" onClick={()=>open('perfil')}/><Row icon={ShieldCheck} color="#3976C9" title="Cambiar contraseña" onClick={()=>open('password')}/><Row icon={Lock} color="#8153C7" title="Privacidad y seguridad" onClick={()=>open('privacidad')}/></Group>
 <Group title="Avisos y automatización"><Row icon={Bell} color="#E87C37" title="Preferencias de avisos" onClick={()=>open('avisos')}/>{!lite&&<Row icon={CalendarClock} color="#3976C9" title="Centro de avisos" to="/recordatorios"/>}<Row icon={Sparkles} title="Automatización y PIPO" onClick={()=>open('futuro')} detail="En desarrollo"/></Group>
 </div><div className="av2-column">
 <Group title="Organizar">{lite?<Row icon={Tags} title="Categorías" onClick={()=>open('categorias')}/>:<><Row icon={ChartPie} color="#8153C7" title="Presupuestos" to="/presupuestos"/><Row icon={CreditCard} color="#3976C9" title="Tarjetas y cuentas" to="/cuentas"/><Row icon={Tags} color="#D45A88" title="Categorías" to="/categorias"/><Row icon={Target} title="Metas de ahorro" to="/metas-ahorro"/><Row icon={CalendarClock} color="#E87C37" title="Recordatorios" to="/recordatorios"/></>}</Group>
 <Group title="Mis datos y aplicación">{!lite&&<Row icon={FileDown} color="#3976C9" title="Exportar movimientos a Excel" to="/exportar"/>}<Row icon={Download} color="#64748B" title="Instalar aplicación" onClick={()=>open('instalar')}/>{android&&<a className="av2-row" href={android}>Descargar aplicación Android</a>}</Group>
 <Group title="Sesión"><Row icon={LogOut} color="#DC2626" title="Cerrar sesión" danger onClick={()=>open('salir')}/></Group>
 <Group title="Acerca de"><Row icon={Info} color="#64748B" title="Glacio" onClick={()=>open('acerca')}/></Group>
 </div></div><footer className="av2-footer">Glacio · Pequeños ahorros. Grandes futuros.</footer>
 {modal==='categorias'?<CategoriasModal onClose={close}/>:modal&&<AjustesPortal><div className="av2-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close()}} onKeyDown={e=>{if(e.key==='Escape')close()}}><section role="dialog" aria-modal="true" aria-labelledby="av2-modal-title" className="av2-modal"><div className="av2-heading"><h2 id="av2-modal-title">{{perfil:'Editar perfil',password:'Cambiar contraseña',avisos:'Preferencias de avisos',privacidad:'Privacidad y seguridad',futuro:'Automatización y PIPO',instalar:'Instalar aplicación',salir:'Cerrar sesión',acerca:'Acerca de Glacio'}[modal]}</h2><button type="button" disabled={busy} onClick={close} aria-label="Cerrar"><X size={20}/></button></div>
 <form onSubmit={save} className="av2-form">
 {modal==='perfil'&&<><label>Nombre<input autoFocus value={name} onChange={e=>setName(e.target.value)} maxLength={60} required/></label><label>Correo electrónico<input value={user?.email||''} readOnly/></label></>}
 {modal==='password'&&<><label>Contraseña actual<input autoFocus type="password" autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)} required/></label><label>Nueva contraseña<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} required/></label><label>Confirmar contraseña<input type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} required/></label><p>Si no recuerdas tu contraseña, utiliza la recuperación desde la pantalla de acceso.</p></>}
 {modal==='avisos'&&<><PushConfiguracion user={user}/><p>Las preferencias se guardan en tu cuenta. Los avisos automáticos respetan estas preferencias.</p>{preferencias.map(([k,t])=><label key={k} className="av2-switchrow"><span>{t}</span><input type="checkbox" role="switch" checked={prefs[k]} onChange={e=>setPrefs(p=>({...p,[k]:e.target.checked}))}/></label>)}{prefs.resumen&&<label>Hora preferida<input type="time" required value={prefs.hora} onChange={e=>setPrefs(p=>({...p,hora:e.target.value}))}/></label>}</>}
 {modal==='privacidad'&&<><BiometricSettings/><p>Tu sesión y autenticación utilizan Supabase. No ingreses números completos de tarjetas, CVV ni contraseñas bancarias en tus movimientos. La eliminación integral de cuenta aún no está disponible.</p></>}
 
 {modal==='futuro'&&<p>La lectura de notificaciones bancarias, el modo manos libres y la memoria de PIPO se incorporarán en próximas fases. Actualmente puedes revisar y aceptar movimientos desde Avisos.</p>}
 {modal==='instalar'&&<InstallPwaButton/>}{modal==='acerca'&&<p>Organiza movimientos, presupuestos, cuentas y metas de ahorro en un solo lugar.</p>}{modal==='salir'&&<p>¿Deseas cerrar tu sesión en este dispositivo?</p>}
 {error&&<p role="alert" className="av2-danger">{error}</p>}
 {['perfil','password','avisos','salir'].includes(modal)?<div className="av2-actions"><button type="button" disabled={busy} onClick={close}>Cancelar</button><button type="submit" disabled={busy} className={modal==='salir'?'av2-red':'av2-primary'}>{busy?'Procesando…':modal==='salir'?'Cerrar sesión':'Guardar cambios'}</button></div>:<button type="button" className="av2-primary" onClick={close}>Entendido</button>}
 </form></section></div></AjustesPortal>}
 </div>
}
