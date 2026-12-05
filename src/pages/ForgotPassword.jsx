import {useEffect,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {useAuth} from '../context/AuthContext'
import {nativeAndroid} from '../lib/nativeSession'
import {normalizeEmail,validOtp} from '../lib/authFlow.mjs'
import {AuthShell,Field,Primary,AuthNotice} from '../components/AuthShell'
import {useAuthTask} from '../components/useAuthTask'
export default function ForgotPassword(){
 const [email,setEmail]=useState(''),[code,setCode]=useState(''),[step,setStep]=useState('email'),[cooldown,setCooldown]=useState(0)
 const {verifyRecovery}=useAuth(),navigate=useNavigate(),task=useAuthTask()
 useEffect(()=>{if(cooldown<=0)return;const t=setTimeout(()=>setCooldown(v=>Math.max(0,v-1)),1000);return()=>clearTimeout(t)},[cooldown])
 function send(e){e?.preventDefault();if(cooldown)return;void task.run(async()=>{const r=await supabase.auth.resetPasswordForEmail(normalizeEmail(email),nativeAndroid?{}:{redirectTo:window.location.origin+'/reset-password'});if(r.error)throw r.error;setStep('code');setCooldown(60);task.setNotice('Si existe una cuenta para ese correo, recibirás un código. Revisa también spam.')})}
 function verify(e){e.preventDefault();if(!validOtp(code)){task.setError('Ingresa el código numérico completo.');return}void task.run(async()=>{const r=await verifyRecovery(email,code);if(r.error)throw r.error;if(!r.data?.session)throw new Error('No recovery session');setCode('');navigate('/reset-password',{replace:true})},'otp')}
 return <AuthShell title={step==='email'?'Recupera tu contraseña':'Verifica el código'} subtitle={step==='email'?'Te enviaremos un código para recuperar el acceso a tu cuenta.':'Abre el correo de Glacio e introduce el código. No lo compartas con nadie.'} back="/login" footer={<Link to="/login">Volver al inicio de sesión</Link>}><form className="gl-auth-form" onSubmit={step==='email'?send:verify}><Field label="Correo electrónico" type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="tu@correo.com" disabled={task.busy}/>{step==='code'&&<Field label="Código de recuperación" value={code} onChange={v=>setCode(v.replace(/\D/g,'').slice(0,10))} inputMode="numeric" autoComplete="one-time-code" placeholder="Código del correo" maxLength={10} disabled={task.busy}/>}<AuthNotice error>{task.error}</AuthNotice><AuthNotice>{!task.error&&task.notice}</AuthNotice><Primary busy={task.busy} disabled={step==='code'&&(!validOtp(code)||!email.trim())}>{step==='email'?'Enviar código':'Verificar código'}</Primary>{step==='email'?<button className="gl-auth-link" type="button" disabled={task.busy} onClick={()=>{setStep('code');task.setError('')}}>Ya tengo un código</button>:<button className="gl-auth-secondary" type="button" disabled={task.busy||cooldown>0||!email.trim()} onClick={send}>{cooldown?`Reenviar en ${cooldown} s`:'Reenviar código'}</button>}</form></AuthShell>
}
