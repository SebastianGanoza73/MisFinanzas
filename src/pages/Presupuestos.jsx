import { useEffect, useState } from 'react'
import { PiggyBank, CalendarDays, Plus, Pencil, Trash2, Check, X, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { formatMoney } from '../lib/formatters'
import PresupuestoMensual from '../components/PresupuestoMensual'

const panel = 'rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900'
const primary = 'rounded-xl bg-[#12634D] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50'
const field = 'w-full rounded-xl border border-gray-300 bg-transparent p-3 dark:border-gray-700'
const now = new Date()
const monthNow = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`
export default function Presupuestos(){
 const {user}=useAuth(); const uid=user?.id
 const [periodo,setPeriodo]=useState(monthNow)
 const [datos,setDatos]=useState(null), [error,setError]=useState(''), [busy,setBusy]=useState(false)
 const [form,setForm]=useState(null), [revision,setRevision]=useState(0)
 useEffect(()=>{
  let active=true; setDatos(null); setError(''); setForm(null)
  if(!uid) return
  const start=`${periodo}-01`; const [y,m]=periodo.split('-').map(Number)
  const end=`${y+(m===12?1:0)}-${String(m===12?1:m+1).padStart(2,'0')}-01`
  Promise.all([
   supabase.from('categorias').select('id,nombre').eq('user_id',uid).eq('tipo','egreso'),
   supabase.from('movimientos').select('categoria_id,monto').eq('user_id',uid).eq('tipo','egreso').gte('fecha',start).lt('fecha',end),
   supabase.from('presupuestos_categorias').select('categoria_id,monto').eq('user_id',uid).eq('periodo',start)
  ]).then(results=>{if(!active)return; const failure=results.find(r=>r.error); if(failure){setError(failure.error.message);return} setDatos({cats:results[0].data,movs:results[1].data,limits:results[2].data})}).catch(e=>{if(active)setError(e.message)})
  return ()=>{active=false}
 },[uid,periodo,revision])
 const cats=datos?.cats||[], limits=datos?.limits||[], movs=datos?.movs||[]
 const spent=id=>movs.filter(m=>String(m.categoria_id)===String(id)).reduce((a,m)=>a+Number(m.monto),0)
 const total=movs.reduce((a,m)=>a+Number(m.monto),0)
 const available=cats.filter(c=>!limits.some(l=>l.categoria_id===String(c.id)))
 async function save(e){e.preventDefault(); if(!form||!uid||busy)return; const n=Number(form.monto); if(!/^\d+(\.\d{1,2})?$/.test(form.monto)||n<=0||n>9999999999.99){setError('Introduce un monto válido con hasta dos decimales.');return} setBusy(true);setError(''); try{const {error}=await supabase.from('presupuestos_categorias').upsert({user_id:uid,periodo:`${periodo}-01`,categoria_id:String(form.id),monto:n},{onConflict:'user_id,periodo,categoria_id'});if(error)throw error;setForm(null);setRevision(v=>v+1)}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function remove(id){if(busy||!window.confirm('¿Eliminar este límite? Tus movimientos no se borrarán.'))return;setBusy(true);setError('');try{const {error}=await supabase.from('presupuestos_categorias').delete().eq('user_id',uid).eq('periodo',`${periodo}-01`).eq('categoria_id',id);if(error)throw error;setRevision(v=>v+1)}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <div className="space-y-5">
 <header className="rounded-[24px] bg-[#12634D] p-5 text-white sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><Link to="/" className="mb-3 inline-flex items-center gap-2 text-xs text-white"><ArrowLeft size={15}/> Inicio</Link><h1 className="text-2xl font-bold">Presupuestos</h1><p className="mt-1 text-sm text-white/80">Planifica tus gastos y protege tus ahorros.</p></div><label className="flex items-center gap-2 rounded-xl bg-white/10 p-3"><CalendarDays size={18}/><input aria-label="Mes del presupuesto" type="month" value={periodo} disabled={busy} onChange={e=>{if(e.target.value)setPeriodo(e.target.value)}} className="bg-transparent text-white [color-scheme:dark]"/></label></div><div className="mt-5 rounded-2xl border border-white/25 bg-white/10 p-4"><p className="text-sm text-white/80">Gastos del periodo</p><p className="mt-2 text-3xl font-bold">{datos?formatMoney(total):'—'}</p></div></header>
 {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
 {!datos&&!error&&<p>Cargando presupuestos…</p>}
 {datos&&<div className="grid items-start gap-5 lg:grid-cols-2"><div className="space-y-5"><PresupuestoMensual key={periodo} periodo={periodo} gastos={total} loadingGastos={false}/><section className={panel}><h2 className="flex items-center gap-2 font-bold"><PiggyBank size={20}/> Cómo funcionan los límites</h2><p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Los límites por categoría son independientes del presupuesto general. No reservan dinero ni modifican tu saldo. Se aplican únicamente al mes seleccionado.</p></section></div>
 <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Por categoría</h2><p className="text-xs text-gray-500">Establece un límite para cada tipo de gasto.</p></div><button disabled={busy||!available.length} className={primary} onClick={()=>setForm({id:String(available[0].id),monto:'',editing:false})}><Plus className="mr-1 inline" size={16}/> Añadir</button></div>
 {form&&<form onSubmit={save} className="mt-4 space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700"><label className="block text-sm">Categoría<select disabled={form.editing||busy} className={field} value={form.id} onChange={e=>setForm({...form,id:e.target.value})}>{(form.editing?cats.filter(c=>String(c.id)===form.id):available).map(c=><option key={c.id} value={String(c.id)} className="text-gray-900">{c.nombre}</option>)}</select></label><label className="block text-sm">Límite (S/)<input required type="number" min="0.01" step="0.01" className={field} value={form.monto} onChange={e=>setForm({...form,monto:e.target.value})}/></label><div className="flex gap-2"><button disabled={busy} className={primary}><Check size={16} className="inline"/> Guardar</button><button type="button" disabled={busy} onClick={()=>setForm(null)} className="rounded-xl border px-3"><X size={16} className="inline"/> Cancelar</button></div></form>}
 {!limits.length&&!form&&<p className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-500 dark:bg-gray-800">Todavía no tienes límites por categoría.</p>}
 {limits.map(l=>{const cat=cats.find(c=>String(c.id)===l.categoria_id),g=spent(l.categoria_id),n=Number(l.monto),p=g/n*100;return <div key={l.categoria_id} className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800"><div className="flex items-center gap-2"><h3 className="flex-1 text-sm font-semibold">{cat?.nombre||'Categoría eliminada'}</h3><span className="text-sm font-semibold">{p.toFixed(1)}%</span><button disabled={busy||!cat} aria-label="Editar límite" onClick={()=>setForm({id:l.categoria_id,monto:String(n),editing:true})}><Pencil size={17}/></button><button disabled={busy} aria-label="Eliminar límite" onClick={()=>remove(l.categoria_id)}><Trash2 size={17}/></button></div><div className="mt-3 h-2 rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full" style={{width:`${Math.min(100,p)}%`,background:p>=100?'#DC4C4C':p>=80?'#D99A28':'#2FB481'}}/></div><div className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-gray-500"><span>{formatMoney(g)} de {formatMoney(n)}</span><span>{g>n?'Excedido: ':'Disponible: '}{formatMoney(Math.abs(n-g))}</span></div></div>})}
 </section></div>}
 </div>
}
