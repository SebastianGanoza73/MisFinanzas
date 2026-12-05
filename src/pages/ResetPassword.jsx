import {useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {useAuth} from '../context/AuthContext'
import {validatePassword} from '../lib/authFlow.mjs'
import {AuthShell,Field,Primary,AuthNotice} from '../components/AuthShell'
import {useAuthTask} from '../components/useAuthTask'
export default function ResetPassword(){
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState('')
 const {user,recoveryRequired,completeRecovery,setNecesitaPassword,signOut}=useAuth(),navigate=useNavigate(),task=useAuthTask()
 if(!user||!recoveryRequired)return <AuthShell title="Verifica tu identidad" subtitle="Necesitas un código válido para restablecer tu contraseña." back="/login" footer={<Link to="/login">Volver al inicio de sesión</Link>}><Link className="gl-auth-primary" to="/forgot-password">Solicitar código</Link></AuthShell>
 function save(e){e.preventDefault();const message=validatePassword(password,confirm);if(message){task.setError(message);return}void task.run(async()=>{const r=await supabase.auth.updateUser({password});if(r.error)throw r.error;setPassword('');setConfirm('');try{await supabase.from('profiles').update({has_password:true}).eq('user_id',user.id)}catch{/* Password already changed; profile is auxiliary. */}setNecesitaPassword(false);completeRecovery();navigate('/',{replace:true})})}
 function cancel(){void task.run(async()=>{const r=await signOut();if(r.error)throw r.error;navigate('/login',{replace:true})})}
 return <AuthShell title="Nueva contraseña" subtitle="Elige una contraseña segura para tu cuenta."><form className="gl-auth-form" onSubmit={save}><Field label="Nueva contraseña" type="password" value={password} onChange={setPassword} autoComplete="new-password" minLength={8} disabled={task.busy}/><Field label="Confirmar contraseña" type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" disabled={task.busy}/><AuthNotice error>{task.error}</AuthNotice><Primary busy={task.busy}>Guardar contraseña</Primary><button type="button" className="gl-auth-secondary" disabled={task.busy} onClick={cancel}>Cancelar y cerrar sesión</button></form></AuthShell>
}
