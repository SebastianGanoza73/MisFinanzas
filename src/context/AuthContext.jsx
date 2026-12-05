import SessionGate from '../components/SessionGate'
import { nativeAndroid } from '../lib/nativeSession'
import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { googleSignIn, watchNativeAuth } from '../lib/nativeAuth'
import { normalizeEmail } from '../lib/authFlow.mjs'

const AuthContext = createContext()
const RECOVERY_KEY='glacio:recovery-owner-v1'
const readRecovery=()=>{try{return localStorage.getItem(RECOVERY_KEY)||null}catch{return null}}
function storeRecovery(owner){try{if(owner)localStorage.setItem(RECOVERY_KEY,owner);else localStorage.removeItem(RECOVERY_KEY)}catch{/* UI state still protects the current session. */}}
export function AuthProvider({children}){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true)
 const [necesitaPassword,setNecesitaPassword]=useState(false),[profileReady,setProfileReady]=useState(false)
 const [recoveryOwner,setRecoveryOwner]=useState(readRecovery),[authNotice,setAuthNotice]=useState('')
 const [mostrarAviso,setMostrarAviso]=useState(false)
 const warningRef=useRef(false),timers=useRef([])
 const setRecovery=useCallback(owner=>{storeRecovery(owner);setRecoveryOwner(owner)},[])
 const signOut=useCallback(async(scope)=>{
  const result=await supabase.auth.signOut({scope:scope==='local'?'local':'global'})
  if(!result.error){setRecovery(null);setNecesitaPassword(false);setMostrarAviso(false);setAuthNotice('')}
  return result
 },[setRecovery])
 useEffect(()=>{
  let active=true,authEvents=0
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(!active)return
   authEvents++
   const owner=session?.user?.id||null
   if(event==='PASSWORD_RECOVERY'&&owner)setRecovery(owner)
   if(event==='SIGNED_OUT')setRecovery(null)
   setUser(session?.user||null);setLoading(false)
  })
  const initialEvents=authEvents
  supabase.auth.getSession().then(({data,error})=>{
   if(!active||authEvents!==initialEvents)return
   if(error)setAuthNotice('No pudimos restaurar tu sesión. Vuelve a ingresar.')
   setUser(data?.session?.user||null);setLoading(false)
  }).catch(()=>{if(active&&authEvents===initialEvents){setLoading(false);setAuthNotice('No pudimos restaurar tu sesión. Vuelve a ingresar.')}})
  const stop=watchNativeAuth(supabase,()=>{if(active)setAuthNotice('')},()=>{if(active)setAuthNotice('No pudimos completar el acceso con Google. Intenta nuevamente desde Glacio.')})
  return()=>{active=false;subscription.unsubscribe();stop()}
 },[setRecovery])
 useEffect(()=>{
  let active=true
  setProfileReady(false);setNecesitaPassword(false)
  if(!user?.id)return
  const owner=user.id
  const provider=user.app_metadata?.provider||'email'
  async function profile(){
   let {data,error}=await supabase.from('profiles').select('has_password, provider').eq('user_id',owner).maybeSingle()
   if(error)throw error
   if(!data){
    const r=await supabase.from('profiles').upsert({user_id:owner,email:user.email,display_name:user.user_metadata?.display_name||user.user_metadata?.full_name||'',provider,has_password:provider==='email'},{onConflict:'user_id',ignoreDuplicates:true})
    if(r.error)throw r.error
    const read=await supabase.from('profiles').select('has_password, provider').eq('user_id',owner).maybeSingle()
    if(read.error)throw read.error
    data=read.data
   }
   if(active){setNecesitaPassword(data?.provider==='google'&&data?.has_password===false);setProfileReady(!!data)}
  }
  profile().catch(()=>{if(active)setProfileReady(false)})
  return()=>{active=false}
 },[user?.id])
 const clearTimers=useCallback(()=>{timers.current.forEach(clearTimeout);timers.current=[]},[])
 const restartTimer=useCallback(()=>{
  clearTimers();warningRef.current=false;setMostrarAviso(false)
  timers.current=[setTimeout(()=>{warningRef.current=true;setMostrarAviso(true)},280000),setTimeout(()=>{void signOut()},300000)]
 },[clearTimers,signOut])
 useEffect(()=>{
  clearTimers();warningRef.current=false;setMostrarAviso(false)
  if(!user||nativeAndroid||recoveryOwner===user.id)return
  restartTimer()
  const events=['mousemove','mousedown','keydown','touchstart','scroll']
  const activity=()=>{if(!warningRef.current)restartTimer()}
  events.forEach(e=>window.addEventListener(e,activity))
  return()=>{events.forEach(e=>window.removeEventListener(e,activity));clearTimers()}
 },[user?.id,recoveryOwner,clearTimers,restartTimer])
 const signUp=(email,password,displayName)=>supabase.auth.signUp({email:normalizeEmail(email),password,options:{data:{display_name:displayName.trim(),full_name:displayName.trim()}}})
 const signIn=(email,password)=>supabase.auth.signInWithPassword({email:normalizeEmail(email),password})
 const signInWithGoogle=()=>googleSignIn(supabase)
 const verifyRecovery=async(email,token)=>{
  const result=await supabase.auth.verifyOtp({email:normalizeEmail(email),token:token.trim(),type:'recovery'})
  if(!result.error&&result.data?.session?.user){setRecovery(result.data.session.user.id)}
  return result
 }
 const recoveryRequired=!!user&&recoveryOwner===user.id
 return <AuthContext.Provider value={{user,loading,necesitaPassword,setNecesitaPassword,profileReady,signUp,signIn,signInWithGoogle,signOut,verifyRecovery,recoveryRequired,completeRecovery:()=>setRecovery(null),authNotice,setAuthNotice}}>
  <SessionGate user={user} loading={loading} signOut={signOut}>{children}</SessionGate>
  {mostrarAviso&&<div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] px-4"><div className="bg-white dark:bg-gray-900 rounded-xl p-6"><h2 className="font-bold">¿Sigues ahí?</h2><p className="text-sm text-gray-500 mb-4">Tu sesión se cerrará pronto.</p><div className="flex gap-2"><button onClick={signOut} className="border rounded-lg px-4 py-2">Cerrar sesión</button><button onClick={restartTimer} className="bg-brand-600 text-white rounded-lg px-4 py-2">Sigo aquí</button></div></div></div>}
 </AuthContext.Provider>
}
export function useAuth(){return useContext(AuthContext)}
