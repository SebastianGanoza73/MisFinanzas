import {useState} from 'react'
import {Navigate,Link,useNavigate} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {useAuth} from '../context/AuthContext'
import {validatePassword} from '../lib/authFlow.mjs'
import {AuthShell,Field,Primary,AuthNotice} from '../components/AuthShell'
import {useAuthTask} from '../components/useAuthTask'
export default function CrearPassword(){
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState('')
 const {user,necesitaPassword,profileReady,setNecesitaPassword}=useAuth(),navigate=useNavigate(),task=useAuthTask()
 if(!user)return <Navigate to="/login" replace/>
 if(!profileReady)return <AuthShell title="Configura tu contraseña" subtitle="Estamos comprobando tu perfil." back="/ajustes"><Link className="gl-auth-link" to="/ajustes">Volver a Ajustes</Link></AuthShell>
 if(!necesitaPassword)return <Navigate to="/ajustes" replace/>
 function save(e){e.preventDefault();const message=validatePassword(password,confirm);if(message){task.setError(message);return}void task.run(async()=>{const r=await supabase.auth.updateUser({password});if(r.error)throw r.error;setPassword('');setConfirm('');const p=await supabase.from('profiles').update({has_password:true}).eq('user_id',user.id);if(p.error){task.setNotice('Contraseña guardada. El perfil aún no se pudo actualizar. Puedes volver a Ajustes.');return}setNecesitaPassword(false);navigate('/ajustes',{replace:true})})}
 return <AuthShell title="Configura tu contraseña" subtitle="Es opcional. También puedes seguir entrando con Google." back="/ajustes"><form className="gl-auth-form" onSubmit={save}><Field label="Nueva contraseña" type="password" value={password} onChange={setPassword} autoComplete="new-password" minLength={8} disabled={task.busy}/><Field label="Confirmar contraseña" type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" disabled={task.busy}/><AuthNotice error>{task.error}</AuthNotice><AuthNotice>{task.notice}</AuthNotice><Primary busy={task.busy}>Guardar contraseña</Primary><Link className="gl-auth-link" to="/ajustes">Ahora no</Link></form></AuthShell>
}
