export const NATIVE_AUTH_RETURN = 'com.misfinanzas.app://auth/google'
export const normalizeEmail = value => String(value || '').trim().toLowerCase()
export const validOtp = value => /^\d{6,10}$/.test(String(value || '').trim())
export function validateRegistration(name,email,password,confirm){
 if(!String(name||'').trim()||String(name).trim().length>60)return 'Escribe un nombre de 1 a 60 caracteres.'
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email)))return 'Ingresa un correo válido.'
 return validatePassword(password,confirm)
}
export function validatePassword(password,confirm){
 if(typeof password!=='string'||password.length<8)return 'Usa al menos 8 caracteres.'
 if(new TextEncoder().encode(password).length>72)return 'La contraseña no puede superar 72 bytes.'
 if(password!==confirm)return 'Las contraseñas no coinciden.'
 return ''
}
export function parseNativeReturn(value){
 try{
  const u=new URL(value)
  if(u.protocol!=='com.misfinanzas.app:'||u.hostname!=='auth'||u.port||u.username||u.password||u.pathname!=='/google'||u.hash)return null
  if(u.searchParams.has('error')||u.searchParams.has('error_code'))return {error:true}
  const codes=u.searchParams.getAll('code')
  if(codes.length!==1||!codes[0]||codes[0].length>2048)return null
  const flowId=u.searchParams.get('sb_flow_id')
  return {code:codes[0],...(flowId?{flowId}:{})}
 }catch{return null}
}
export function validAuthorizeUrl(value,base){
 try{const u=new URL(value),b=new URL(base);return u.protocol==='https:'&&u.origin===b.origin&&!u.username&&!u.password&&!u.hash&&u.pathname==='/auth/v1/authorize'}catch{return false}
}
export function authError(error,mode='general'){
 const code=error?.code||''
 if(error?.status===429||['over_email_send_rate_limit','over_request_rate_limit'].includes(code))return 'Demasiados intentos. Espera un momento y vuelve a intentar.'
 if(['otp_expired','flow_state_expired','flow_state_not_found','bad_code_verifier'].includes(code))return 'El código o la solicitud expiró. Solicita uno nuevo.'
 if(code==='email_not_confirmed')return 'Confirma tu correo antes de iniciar sesión.'
 if(code==='weak_password')return 'La contraseña no cumple los requisitos de seguridad.'
 if(mode==='login'&&['invalid_credentials','invalid_grant'].includes(code))return 'Correo o contraseña incorrectos.'
 if(mode==='otp')return 'No pudimos verificar el código. Revisa el correo y vuelve a intentarlo.'
 if(mode==='google')return 'No pudimos completar el acceso con Google. Intenta nuevamente.'
 return 'No pudimos completar la solicitud. Comprueba tu conexión e inténtalo de nuevo.'
}
