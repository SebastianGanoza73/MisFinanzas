import {confirmDiscard,dismissGlacioDialog} from '../lib/glacioDialog'
import {useLayoutEffect,useRef} from 'react'
import {useLocation,useNavigate,useNavigationType} from 'react-router-dom'
import {useAuth} from '../context/AuthContext'
import {registerBackHandler,rememberRoute,backDestination} from '../lib/androidBack.mjs'
import {handleLocalBack} from '../lib/useAndroidBack'
import {activePortalBack} from './ModalOverlayPortal'

export default function AndroidNavigation(){
 const location=useLocation(),navigate=useNavigate(),kind=useNavigationType()
 const {user,loading}=useAuth()
 const history=useRef(new Map()),owner=useRef(undefined),latest=useRef(null),lastBack=useRef(0)
 useLayoutEffect(()=>{
  const uid=user?.id||null
  if(!loading&&owner.current!==uid){history.current.clear();owner.current=uid}
  const index=window.history.state?.idx
  rememberRoute(history.current,index,location.pathname,kind)
  latest.current={path:location.pathname,index,authenticated:!!user,loading,navigate}
 },[location,kind,user?.id,loading,navigate])
 useLayoutEffect(()=>{
  const unregister=registerBackHandler(window,()=>{
   if(dismissGlacioDialog())return true
   const state=latest.current
   if(!state||state.loading||document.body.classList.contains('mf-bio-locked'))return true
   // Keep rapid repeated gestures from acting on a route which is unmounting.
   const now=Date.now();if(now-lastBack.current<250)return true;lastBack.current=now
   const dialogs=[...document.querySelectorAll('dialog[open]')]
   const dialog=document.activeElement?.closest('dialog[open]')||dialogs.at(-1)
   const portal=activePortalBack()
   const scope=dialog||portal?.element||document
   const select=scope.querySelector('[data-glacio-back-select] button[aria-expanded="true"]')
   if(select&&!select.disabled){select.click();return true}
   if(dialog){
    const close=()=>{if(dialog.open&&dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close()}
    if(dialog.dataset.glacioBack!=='cancel'&&dialog.querySelector('form input:not([type="hidden"]),form textarea,form select'))void confirmDiscard().then(ok=>{if(ok)close()});else close()
    return true
   }
   if(portal){portal.run();return true}
   const goBack=()=>{
   if(latest.current!==state)return true
   const destination=backDestination(state.path,state.index,history.current,state.authenticated)
   if(destination.kind==='exit')return false
   if(destination.kind==='history')state.navigate(destination.delta)
   else state.navigate(destination.to,{replace:true})
   return true
   }
   if(handleLocalBack(goBack))return true
   return goBack()
  })
  return unregister
 },[])
 return null
}
