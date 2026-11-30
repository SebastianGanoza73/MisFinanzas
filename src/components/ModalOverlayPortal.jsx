import {useLayoutEffect,useRef} from 'react'
import {createPortal} from 'react-dom'
const stack=[]
let restore=null
function refresh(){stack.forEach((el,i)=>{el.inert=i!==stack.length-1;el.style.zIndex=String(2147482000+i)})}
export default function ModalOverlayPortal({children}){
 const ref=useRef(null)
 useLayoutEffect(()=>{
  const el=ref.current, root=document.getElementById('root'), html=document.documentElement, body=document.body, previous=document.activeElement
  if(!el)return
  if(!stack.length){const h=html.style.overflow,b=body.style.overflow, inert=root?.inert;html.style.overflow='hidden';body.style.overflow='hidden';if(root)root.inert=true;restore=()=>{html.style.overflow=h;body.style.overflow=b;if(root)root.inert=inert}}
  stack.push(el);refresh()
  const vp=window.visualViewport
  const resize=()=>{el.style.setProperty('--mf-modal-height',`${vp?.height??window.innerHeight}px`);el.style.setProperty('--mf-modal-top',`${vp?.offsetTop??0}px`)}
  resize();vp?.addEventListener('resize',resize);vp?.addEventListener('scroll',resize);window.addEventListener('resize',resize)
  if(!el.contains(document.activeElement)){const target=el.querySelector('[role="dialog"]')||el.firstElementChild?.firstElementChild;if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true})}}
  return ()=>{vp?.removeEventListener('resize',resize);vp?.removeEventListener('scroll',resize);window.removeEventListener('resize',resize);const i=stack.indexOf(el);if(i>=0)stack.splice(i,1);refresh();if(!stack.length){restore?.();restore=null}if(previous instanceof HTMLElement&&previous.isConnected&&!previous.closest('[inert]'))previous.focus({preventScroll:true})}
 },[])
 return createPortal(<div ref={ref} className="mf-modal-portal av2-portal">{children}</div>,document.body)
}
