import {useEffect,useState} from 'react'
import {Link,useNavigate,useLocation} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {nativeAndroid} from '../lib/nativeSession'
import {AuthShell,Field,Primary,GoogleButton,AuthNotice,AuthDivider} from '../components/AuthShell'
import {useAuthTask} from '../components/useAuthTask'
export default function Auth(){
 const [email,setEmail]=useState(''),[password,setPassword]=useState('')
 const {user,signIn,signInWithGoogle,recoveryRequired,authNotice,setAuthNotice}=useAuth()
 const task=useAuthTask(),navigate=useNavigate(),location=useLocation()
 useEffect(()=>{if(user)navigate(recoveryRequired?'/reset-password':'/',{replace:true})},[user?.id,recoveryRequired,navigate])
 function login(e){e.preventDefault();setAuthNotice('');void task.run(async()=>{const r=await signIn(email,password);if(r.error?.code==='email_not_confirmed'){navigate('/register',{state:{confirmEmail:email}});return}if(r.error)throw r.error;if(r.data?.session)navigate('/',{replace:true})},'login')}
 function google(){setAuthNotice('');void task.run(async()=>{const r=await signInWithGoogle();if(r.error)throw r.error;if(nativeAndroid)task.setNotice('Completa el acceso en Google. Si lo cancelaste, puedes volver a intentarlo.')},'google')}
 return <AuthShell title="Bienvenido de nuevo" subtitle="Tu dinero y tus metas, siempre contigo." footer={<>¿No tienes cuenta? <Link to="/register">Crear cuenta</Link></>}>
  <GoogleButton disabled={task.busy} onClick={google}/><AuthDivider>o inicia sesión con tu correo</AuthDivider>
  <form className="gl-auth-form" onSubmit={login}><Field label="Correo electrónico" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="tu@correo.com" disabled={task.busy}/><Field label="Contraseña" type="password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Tu contraseña" disabled={task.busy}/><Link className="gl-auth-link end" to="/forgot-password">¿Olvidaste tu contraseña?</Link><AuthNotice error>{task.error||authNotice}</AuthNotice><AuthNotice>{!task.error&&!authNotice&&(task.notice||location.state?.notice)}</AuthNotice><Primary busy={task.busy}>Iniciar sesión</Primary></form>
 </AuthShell>
}
