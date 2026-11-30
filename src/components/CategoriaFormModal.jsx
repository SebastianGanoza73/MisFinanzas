import { useState, useEffect } from 'react'
import { Tag, Utensils, Car, House, ShoppingCart, ShoppingBag, Gamepad2, HeartPulse, GraduationCap, Shirt, Smartphone, PawPrint, Repeat, Briefcase, Wallet, PiggyBank, Plane, Gift, Coffee, Banknote, X, Check } from 'lucide-react'

export const iconos = {tag:Tag, utensils:Utensils, car:Car, house:House, shoppingCart:ShoppingCart, shoppingBag:ShoppingBag, gamepad:Gamepad2, health:HeartPulse, education:GraduationCap, shirt:Shirt, smartphone:Smartphone, pet:PawPrint, repeat:Repeat, work:Briefcase, wallet:Wallet, savings:PiggyBank, travel:Plane, gift:Gift, coffee:Coffee, money:Banknote}
const nombres = ['Etiqueta','Comida','Transporte','Vivienda','Supermercado','Compras','Entretenimiento','Salud','Educación','Ropa','Tecnología','Mascotas','Suscripciones','Trabajo','Billetera','Ahorros','Viajes','Regalos','Café','Dinero']
const colores = ['#12634D','#2FB481','#3976C9','#8954C7','#D45A58','#D99A28','#E87C37','#64748B','#DB5796','#008C96']
const legacy = {'💰':'money','🍔':'utensils','🚌':'car','🏠':'house','🎮':'gamepad','🛒':'shoppingCart','💊':'health','🎓':'education','✈️':'travel','🎯':'savings','📱':'smartphone','🐾':'pet'}
export function CategoriaIcon({categoria}) {
  const key = categoria.icono_ui && categoria.icono_ui !== 'tag' ? categoria.icono_ui : legacy[categoria.icono] || 'tag'
  const Icon = iconos[key] || Tag
  const color = /^#[0-9a-f]{6}$/i.test(categoria.color) ? categoria.color : '#12634D'
  return <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{backgroundColor:color+'22',color}}><Icon size={21} strokeWidth={1.7}/></span>
}
const field = 'w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm dark:border-gray-700 dark:bg-gray-800'
export default function CategoriaFormModal({categoria, categorias=[], padre=null, onClose, onSave}) {
  const [nombre,setNombre]=useState(categoria?.nombre || '')
  const [tipo,setTipo]=useState(categoria?.tipo || padre?.tipo || 'egreso')
  const [parent,setParent]=useState(categoria?.parent_id || padre?.id || '')
  const [icono,setIcono]=useState(categoria?.icono_ui !== 'tag' && categoria?.icono_ui ? categoria.icono_ui : legacy[categoria?.icono] || 'tag')
  const [color,setColor]=useState(categoria?.color || padre?.color || colores[0])
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{ const fn=e=>{if(e.key==='Escape'&&!loading)onClose()}; document.addEventListener('keydown',fn);return ()=>document.removeEventListener('keydown',fn)},[onClose,loading])
  async function submit(e){
    e.preventDefault(); if(loading)return;setError('')
    const n=nombre.trim();if(!n){setError('Introduce un nombre.');return}
    if(categorias.some(c=>c.id!==categoria?.id && c.tipo===tipo && (c.parent_id||'')===parent && c.nombre.trim().toLowerCase()===n.toLowerCase())){setError('Ya existe una categoría con ese nombre.');return}
    setLoading(true)
    try {const datos={nombre:n,icono_ui:icono,color,icono:Object.keys(legacy).find(k=>legacy[k]===icono) || categoria?.icono || '💰'};if(!categoria)Object.assign(datos,{tipo,parent_id:parent||null,activa:true});const r=await onSave(datos);if(r?.error)throw r.error;onClose()}catch(e){setError(e.message||'No se pudo guardar.')}finally{setLoading(false)}
  }
  return <div className="fixed inset-0 z-[70] grid place-items-center bg-black/45 p-4 backdrop-blur-sm" onMouseDown={e=>{if(e.target===e.currentTarget&&!loading)onClose()}}><form onSubmit={submit} role="dialog" aria-modal="true" aria-label="Formulario de categoría" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 space-y-5 dark:bg-gray-900 text-gray-900 dark:text-gray-100">
    <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{categoria?'Editar categoría':parent?'Nueva subcategoría':'Nueva categoría'}</h2><button type="button" disabled={loading} onClick={onClose} aria-label="Cerrar"><X/></button></div>
    <label className="block space-y-2 text-sm">Nombre<input autoFocus required maxLength={60} className={field} value={nombre} onChange={e=>setNombre(e.target.value)}/></label>
    <label className="block space-y-2 text-sm">Tipo<select disabled={!!categoria||!!padre} className={field} value={tipo} onChange={e=>{setTipo(e.target.value);setParent('')}}><option value="egreso">Gasto</option><option value="ingreso">Ingreso</option></select></label>
    <label className="block space-y-2 text-sm">Categoría principal<select disabled={!!categoria||!!padre} className={field} value={parent} onChange={e=>setParent(e.target.value)}><option value="">Ninguna</option>{categorias.filter(c=>!c.parent_id&&c.tipo===tipo&&(c.activa!==false||c.id===parent)).map(c=><option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
    <div><p className="mb-2 text-sm font-medium">Icono</p><div className="grid grid-cols-5 sm:grid-cols-7 gap-2">{Object.entries(iconos).map(([k,I],i)=><button type="button" key={k} title={nombres[i]} aria-label={nombres[i]} aria-pressed={icono===k} onClick={()=>setIcono(k)} className={'grid aspect-square place-items-center rounded-xl border '+(icono===k?'border-emerald-600 bg-emerald-50 dark:bg-emerald-950':'border-gray-200 dark:border-gray-700')}><I size={20} strokeWidth={1.7} style={{color}}/></button>)}</div></div>
    <div><p className="mb-2 text-sm font-medium">Color</p><div className="flex flex-wrap gap-2">{colores.map(c=><button key={c} type="button" aria-label={c} aria-pressed={color===c} onClick={()=>setColor(c)} style={{background:c}} className="grid size-8 place-items-center rounded-full text-white">{color===c&&<Check size={17}/>}</button>)}</div></div>
    <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><CategoriaIcon categoria={{icono_ui:icono,color}}/><span>{nombre||'Vista previa'}</span></div>
    {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="flex gap-3"><button type="button" disabled={loading} onClick={onClose} className="flex-1 rounded-xl border border-gray-200 p-3 dark:border-gray-700">Cancelar</button><button disabled={loading} className="flex-1 rounded-xl bg-[#12634D] p-3 font-semibold text-white disabled:opacity-50">{loading?'Guardando...':'Guardar'}</button></div>
  </form></div>
}
