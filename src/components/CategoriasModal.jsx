import {useState,useEffect} from 'react'
import {Plus,Pencil,Search,X,Archive,RotateCcw} from 'lucide-react'
import {useCategorias} from '../hooks/useCategorias'
import CategoriaFormModal,{CategoriaIcon} from './CategoriaFormModal'

export function GestorCategorias({onClose}) {
  const {categorias,loading,error,addCategoria,updateCategoria}=useCategorias()
  const [filtro,setFiltro]=useState('todos')
  const [buscar,setBuscar]=useState('')
  const [archivadas,setArchivadas]=useState(false)
  const [form,setForm]=useState(null)
  const [ocupado,setOcupado]=useState(false)
  const [mensaje,setMensaje]=useState('')
  useEffect(()=>{if(!onClose)return;const fn=e=>{if(e.key==='Escape'&&!form&&!ocupado)onClose()};document.addEventListener('keydown',fn);return ()=>document.removeEventListener('keydown',fn)},[onClose,form,ocupado])
  const match=c=>c.nombre.toLowerCase().includes(buscar.trim().toLowerCase())
  const visible=c=>archivadas||c.activa!==false
  const padres=categorias.filter(c=>!c.parent_id&&visible(c)&&(filtro==='todos'||c.tipo===filtro)&&(match(c)||categorias.some(h=>h.parent_id===c.id&&visible(h)&&match(h))))
  async function estado(c){if(ocupado)return;setOcupado(true);setMensaje('');try{const r=await updateCategoria(c.id,{activa:c.activa===false});if(r.error)throw r.error}catch(e){setMensaje(e.message)}finally{setOcupado(false)}}
  function fila(c,padre){return <div key={c.id} className="flex items-center gap-3 rounded-xl p-2"><CategoriaIcon categoria={c}/><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{c.nombre}</p><p className="text-xs text-gray-500">{c.activa===false?'Desactivada':padre?.activa===false?'Principal desactivada':padre?'Subcategoría':c.tipo==='ingreso'?'Ingreso':'Gasto'}</p></div><button aria-label={'Editar '+c.nombre} onClick={()=>setForm({categoria:c})} className="p-2 text-gray-500"><Pencil size={17}/></button><button disabled={ocupado} aria-label={(c.activa===false?'Restaurar ':'Desactivar ')+c.nombre} onClick={()=>estado(c)} className="p-2 text-gray-500">{c.activa===false?<RotateCcw size={17}/>:<Archive size={17}/>}</button></div>}
  return <div className="space-y-4 text-gray-900 dark:text-gray-100"><div className="flex items-center gap-2"><div className="relative flex-1"><Search size={18} className="absolute left-3 top-3 text-gray-400"/><input aria-label="Buscar categorías" placeholder="Buscar categorías..." value={buscar} onChange={e=>setBuscar(e.target.value)} className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-2 text-sm dark:border-gray-700 dark:bg-gray-900"/></div><button onClick={()=>setForm({})} className="flex items-center gap-1 rounded-xl bg-[#12634D] p-3 text-sm font-semibold text-white"><Plus size={18}/>Nueva</button>{onClose&&<button aria-label="Cerrar" onClick={onClose}><X/></button>}</div>
  <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">{[['todos','Todas'],['egreso','Gastos'],['ingreso','Ingresos']].map(([v,l])=><button key={v} onClick={()=>setFiltro(v)} className={'rounded-lg px-3 py-2 text-xs '+(filtro===v?'bg-white font-semibold shadow-sm dark:bg-gray-700':'text-gray-500')}>{l}</button>)}</div><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={archivadas} onChange={e=>setArchivadas(e.target.checked)}/>Mostrar desactivadas</label></div>
  {(error||mensaje)&&<p role="alert" className="text-sm text-red-600">{mensaje||error.message}</p>}
  {loading?<p className="p-4 text-sm text-gray-500">Cargando...</p>:<div className={'grid gap-3 '+(!onClose?'lg:grid-cols-2':'')}>{padres.map(c=><article key={c.id} className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">{fila(c)}{categorias.filter(h=>h.parent_id===c.id&&visible(h)).map(h=><div key={h.id} className="ml-5 border-l border-gray-200 pl-2 dark:border-gray-700">{fila(h,c)}</div>)}<button disabled={c.activa===false} onClick={()=>setForm({padre:c})} className="flex items-center gap-1 p-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 disabled:opacity-40"><Plus size={14}/>Añadir subcategoría</button></article>)}{!padres.length&&<p className="p-4 text-sm text-gray-500">No hay categorías para mostrar.</p>}</div>}
  {form&&<CategoriaFormModal categoria={form.categoria} padre={form.padre} categorias={categorias} onClose={()=>setForm(null)} onSave={datos=>form.categoria?updateCategoria(form.categoria.id,datos):addCategoria(datos)}/>}
  </div>
}
export default function CategoriasModal({onClose}){return <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 dark:bg-gray-900"><h2 className="mb-4 text-xl font-bold">Gestionar categorías</h2><GestorCategorias onClose={onClose}/></div></div>}
