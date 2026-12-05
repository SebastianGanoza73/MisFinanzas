import './glacio-dialog.css'
let active=null
const icons={warning:'<path d="M10.3 3.8 2.5 17.2a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',danger:'<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>'}
export function dismissGlacioDialog(){if(!active)return false;active.finish(false);return true}
function show(message,{title='Confirmar acción',accept='Confirmar',cancel='Cancelar',tone='warning',notice=false}={}){
 if(active)return Promise.resolve(false)
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog'),previous=document.activeElement
  dialog.className='gl-confirm-dialog';dialog.dataset.tone=tone;dialog.setAttribute('aria-labelledby','gl-confirm-title');dialog.setAttribute('aria-describedby','gl-confirm-message')
  dialog.innerHTML=`<div class="gl-confirm-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[tone]||icons.info}</svg></div><h2 id="gl-confirm-title"></h2><p id="gl-confirm-message"></p><div class="gl-confirm-actions"><button type="button" class="gl-confirm-cancel"></button><button type="button" class="gl-confirm-accept"></button></div>`
  dialog.querySelector('h2').textContent=title;dialog.querySelector('p').textContent=message
  const no=dialog.querySelector('.gl-confirm-cancel'),yes=dialog.querySelector('.gl-confirm-accept');no.textContent=cancel;yes.textContent=accept;no.hidden=notice
  let settled=false
  const finish=value=>{if(settled)return;settled=true;active=null;dialog.remove();if(previous?.isConnected&&!previous.closest('[inert]'))previous.focus({preventScroll:true});resolve(value)}
  active={finish};no.addEventListener('click',()=>finish(false));yes.addEventListener('click',()=>finish(true));dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();finish(false)});dialog.addEventListener('close',()=>finish(false));dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(false)}})
  document.body.append(dialog)
  try{dialog.showModal();(notice?yes:no).focus({preventScroll:true})}catch{finish(false)}
 })
}
export function confirmGlacio(message,options){return show(message,options)}
export function alertGlacio(message,options){return show(message,{title:'Aviso',tone:'info',accept:'Entendido',...options,notice:true})}
export function confirmDiscard(message='Los cambios que no hayas guardado se perderán.'){return confirmGlacio(message,{title:'¿Descartar cambios?',accept:'Descartar',cancel:'Seguir editando',tone:'warning'})}
