import GlacioSelect,{GlacioField,categoryOption} from './GlacioSelect'
import ModalOverlayPortal from './ModalOverlayPortal'
import { useState, useEffect } from 'react'
import { fluent, estiloCategoria, normalizar } from './fluentCategorias'
import { Tag, Utensils, Car, House, ShoppingCart, ShoppingBag, Gamepad2, HeartPulse, GraduationCap, Shirt, Smartphone, PawPrint, Repeat, Briefcase, Wallet, PiggyBank, Plane, Gift, Coffee, Banknote, X, Check } from 'lucide-react'

export const iconos = {tag:Tag, utensils:Utensils, car:Car, house:House, shoppingCart:ShoppingCart, shoppingBag:ShoppingBag, gamepad:Gamepad2, health:HeartPulse, education:GraduationCap, shirt:Shirt, smartphone:Smartphone, pet:PawPrint, repeat:Repeat, work:Briefcase, wallet:Wallet, savings:PiggyBank, travel:Plane, gift:Gift, coffee:Coffee, money:Banknote}
const nombres = ['Etiqueta','Comida','Transporte','Vivienda','Supermercado','Compras','Entretenimiento','Salud','Educación','Ropa','Tecnología','Mascotas','Suscripciones','Trabajo','Billetera','Ahorros','Viajes','Regalos','Café','Dinero']
const colores = ['#12634D','#2FB481','#3976C9','#8954C7','#D45A58','#D99A28','#E87C37','#64748B','#DB5796','#008C96']
const legacy = {'💰':'money','🍔':'utensils','🚌':'car','🏠':'house','🎮':'gamepad','🛒':'shoppingCart','💊':'health','🎓':'education','✈️':'travel','🎯':'savings','📱':'smartphone','🐾':'pet'}
export function CategoriaIcon({categoria, size=38}) {
  const {key,item,color}=estiloCategoria(categoria)
  const [fallo,setFallo]=useState(false)
  useEffect(()=>setFallo(false),[key])
  return <span className="grid shrink-0 place-items-center rounded-full" style={{width:size,height:size,backgroundColor:color+'22'}}>{fallo?<span aria-hidden="true" className="text-xl">{item.emoji}</span>:<img alt="" width={Math.round(size*.7)} height={Math.round(size*.7)} src={`${import.meta.env.BASE_URL}fluent-emoji/${key}.png`} onError={()=>setFallo(true)} className="object-contain"/>}</span>
}
const field = 'w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm dark:border-gray-700 dark:bg-gray-800'
export default function CategoriaFormModal({categoria, categorias=[], padre=null, soloSubcategoria=false, onClose, onSave}) {
  const [nombre,setNombre]=useState(categoria?.nombre || '')
  const [tipo,setTipo]=useState(categoria?.tipo || padre?.tipo || 'egreso')
  const [parent,setParent]=useState(categoria?.parent_id || padre?.id || '')
  const [icono,setIcono]=useState(categoria ? estiloCategoria(categoria).key : padre ? estiloCategoria(padre).key : 'tag')
  const [color,setColor]=useState(categoria ? estiloCategoria(categoria).color : padre ? estiloCategoria(padre).color : colores[0])
  const [busqueda,setBusqueda]=useState('')
  const [palabras,setPalabras]=useState((categoria?.palabras_clave||[]).join(', '))
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{ const fn=e=>{if(e.key==='Escape'&&!loading)onClose()}; document.addEventListener('keydown',fn);return ()=>document.removeEventListener('keydown',fn)},[onClose,loading])
  async function submit(e){
    e.preventDefault(); if(loading)return;setError('')
    if(soloSubcategoria&&!parent){setError('Elige una categoría principal.');return} const n=nombre.trim();if(!n){setError('Introduce un nombre.');return}
    if(categorias.some(c=>c.id!==categoria?.id && c.tipo===tipo && (c.parent_id||'')===parent && c.nombre.trim().toLowerCase()===n.toLowerCase())){setError('Ya existe una categoría con ese nombre.');return}
    setLoading(true)
    try {const datos={nombre:n,palabras_clave:[...new Set(palabras.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))].slice(0,30),icono_ui:icono,color,icono:fluent[icono]?.emoji || '🏷️'};if(!categoria)Object.assign(datos,{tipo,parent_id:parent||null,activa:true});const r=await onSave(datos);if(r?.error)throw r.error;onClose()}catch(e){setError(e.message||'No se pudo guardar.')}finally{setLoading(false)}
  }
  return <ModalOverlayPortal onBack={onClose} backBusy={loading} confirmBack><div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget&&!loading)onClose()}}><form onSubmit={submit} role="dialog" aria-modal="true" aria-label="Formulario de categoría" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 space-y-5 dark:bg-gray-900 text-gray-900 dark:text-gray-100">
    <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{categoria?'Editar categoría':(parent||soloSubcategoria)?'Nueva subcategoría':'Nueva categoría'}</h2><button type="button" disabled={loading} onClick={onClose} aria-label="Cerrar"><X/></button></div>
    <label className="block space-y-2 text-sm">Nombre<input autoFocus required maxLength={60} className={field} value={nombre} onChange={e=>setNombre(e.target.value)}/></label>
    <label className="block space-y-2 text-sm">Tipo<GlacioField disabled={!!categoria||!!padre} className={field} value={tipo} onChange={e=>{setTipo(e.target.value);setParent('')}}><option value="egreso">Gasto</option><option value="ingreso">Ingreso</option></GlacioField></label>
    <label className="block space-y-2 text-sm">Categoría principal<GlacioSelect disabled={!!categoria||!!padre} className={field} value={parent} onChange={setParent} label="Categoría principal" options={[{value:"",label:soloSubcategoria?"Elige una categoría":"Ninguna"},...categorias.filter(c=>!c.parent_id&&c.tipo===tipo&&(c.activa!==false||c.id===parent)).map(categoryOption)]}/></label>
    <div className="space-y-2"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Icono y color</p><div className="rounded-2xl border border-gray-200 p-3 dark:border-gray-700">
    <input className={field} placeholder="Buscar iconos en español" value={busqueda} onChange={e=>setBusqueda(e.target.value)}/>
    {nombre.trim().length>2&&<div className="my-2"><p className="text-xs text-gray-500">Recomendados por nombre</p><div className="flex flex-wrap gap-1">{Object.entries(fluent).filter(([k,v])=>normalizar(nombre).split(/\s+/).some(t=>t.length>2&&normalizar(v.nombre).includes(t))).slice(0,6).map(([k,v])=><button type="button" key={k} title={v.nombre} onClick={()=>{setIcono(k);setColor(v.color)}}><CategoriaIcon categoria={{icono_ui:k,color:v.color}} size={36}/></button>)}</div></div>}
    <p className="my-2 text-xs font-semibold text-gray-500">TODOS LOS ICONOS · {Object.keys(fluent).length}</p><div className="grid max-h-56 grid-cols-6 gap-1 overflow-y-auto sm:grid-cols-8">{Object.entries(fluent).filter(([k,v])=>normalizar(v.nombre+' '+v.folder).includes(normalizar(busqueda))).map(([k,v])=><button type="button" key={k} title={v.nombre} aria-label={v.nombre} aria-pressed={icono===k} onClick={()=>{setIcono(k);setColor(v.color)}} className={'grid aspect-square place-items-center rounded-xl border '+(icono===k?'border-emerald-600 bg-emerald-50 dark:bg-emerald-950':'border-transparent hover:bg-gray-100 dark:hover:bg-gray-800')}><CategoriaIcon categoria={{icono_ui:k,color:v.color}} size={32}/></button>)}</div></div></div>
    <div><p className="mb-2 text-sm font-medium">Color</p><div className="flex flex-wrap gap-2">{colores.map(c=><button key={c} type="button" aria-label={c} aria-pressed={color===c} onClick={()=>setColor(c)} style={{background:c}} className="grid size-8 place-items-center rounded-full text-white">{color===c&&<Check size={17}/>}</button>)}<input type="color" aria-label="Color personalizado" value={color} onChange={e=>setColor(e.target.value)} className="size-8 cursor-pointer"/></div></div>
    <label className="block space-y-2 text-sm">Palabras clave (opcional)<input className={field} maxLength={600} placeholder="pizza, sushi, menú" value={palabras} onChange={e=>setPalabras(e.target.value)}/><span className="block text-xs text-gray-500">Separadas por comas. Se usarán para futuras sugerencias.</span></label>
    <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><CategoriaIcon categoria={{icono_ui:icono,color}}/><span>{nombre||'Vista previa'}</span></div>
    {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="flex gap-3"><button type="button" disabled={loading} onClick={onClose} className="flex-1 rounded-xl border border-gray-200 p-3 dark:border-gray-700">Cancelar</button><button disabled={loading} className="flex-1 rounded-xl bg-[#12634D] p-3 font-semibold text-white disabled:opacity-50">{loading?'Guardando...':'Guardar'}</button></div>
  </form></div></ModalOverlayPortal>
}
