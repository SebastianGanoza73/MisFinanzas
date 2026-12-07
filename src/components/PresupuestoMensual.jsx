import {confirmDiscard, confirmGlacio} from '../lib/glacioDialog'
import { useEffect, useState } from 'react'
import {useAndroidBack} from '../lib/useAndroidBack'
import { PiggyBank, Pencil, Check, X, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { cargarPresupuesto } from '../lib/presupuestos'
import { Link } from 'react-router-dom'
import { formatMoney } from '../lib/formatters'

export default function PresupuestoMensual({ periodo, gastos, loadingGastos, revision = 0, onSaved, destacado = false, dias = 0, renovar = false, datosExternos = null, compacto = false, onSummary }) {
  const { user } = useAuth()
  const uid = user?.id
  const fecha = `${periodo}-01`
  const [dinamico,setDinamico] = useState(false)
  const [monto, setMonto] = useState(null)
  const [valor, setValor] = useState('')
  const [editando, setEditando] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  useAndroidBack(editando||guardando,()=>{if(!guardando)void confirmDiscard().then(ok=>{if(ok)setEditando(false)});return true},10)
  useEffect(() => {
    if (datosExternos) return
    let activo = true
    setCargando(true); setMonto(null); setEditando(false); setError('')
    if (!uid) return () => { activo = false }
    cargarPresupuesto(uid,periodo).then(data=>{
      if(!activo)return
      setMonto(data.monto);setDinamico(data.cfg.dinamico);setCargando(false)
    }).catch(e=>{if(activo){setError(e.message);setCargando(false)}})
    return () => { activo = false }
  }, [uid, fecha, revision, Boolean(datosExternos)])
  async function guardar(e) {
    e.preventDefault()
    const n = Number(valor)
    if (!uid || !Number.isFinite(n) || n <= 0 || n > 9999999999.99 || !/^\d+(\.\d{1,2})?$/.test(valor)) {setError('Ingresa un monto válido, con hasta dos decimales.'); return}
    setGuardando(true); setError('')
    try {
      const {error} = await supabase.from('presupuestos_mensuales').upsert({user_id:uid,periodo:fecha,monto:n},{onConflict:'user_id,periodo'})
      if (error) throw error
      setMonto(n); setEditando(false); onSaved?.()
    } catch { setError('No se pudo guardar. Inténtalo nuevamente.') }
    finally {setGuardando(false)}
  }
  async function eliminar() {
    if (
      !uid ||
      guardando ||
      cargandoVisible ||
      dinamicoVisible ||
      montoVisible === null
    ) return

    setGuardando(true)
    setError('')

    try {
      const confirmed = await confirmGlacio(
        'Se eliminará el presupuesto general de este mes. Tus ingresos, gastos y límites por categoría o cuenta se conservarán.',
        {
          title: '¿Eliminar presupuesto mensual?',
          accept: 'Eliminar',
          tone: 'danger'
        }
      )

      if (!confirmed) return

      const {data, error} = await supabase
        .from('presupuestos_mensuales')
        .delete()
        .eq('user_id', uid)
        .eq('periodo', fecha)
        .select('periodo')
        .single()

      if (error || !data) {
        throw error || new Error('Presupuesto no encontrado')
      }

      setMonto(null)
      setValor('')
      setEditando(false)
      onSaved?.()

    } catch {
      setError('No se pudo eliminar el presupuesto. Inténtalo nuevamente.')
    } finally {
      setGuardando(false)
    }
  }

  const montoVisible = datosExternos ? datosExternos.monto : monto
  const dinamicoVisible = datosExternos ? datosExternos.cfg.dinamico : dinamico
  const cargandoVisible = datosExternos ? false : cargando
  const restante = montoVisible === null ? 0 : montoVisible-gastos
  const porcentaje = montoVisible ? gastos/montoVisible*100 : 0
  useEffect(()=>{onSummary?.({periodo,monto:montoVisible,loading:cargandoVisible,error})},[onSummary,periodo,montoVisible,cargandoVisible,error])
  if (destacado) return <section className="min-w-0 rounded-2xl border border-white/30 bg-white/10 p-4 text-white shadow-sm sm:p-5">
    <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Presupuesto en soles</h2>{!dinamicoVisible && !cargandoVisible && montoVisible !== null && !editando && <div className="flex items-center gap-1">
  <button
    type="button"
    disabled={guardando}
    aria-label="Editar presupuesto"
    title="Editar presupuesto"
    onClick={()=>{setValor(String(montoVisible));setEditando(true)}}
    className="grid size-9 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-50"
  >
    <Pencil size={18}/>
  </button>

  <button
    type="button"
    disabled={guardando}
    aria-label="Eliminar presupuesto"
    title="Eliminar presupuesto"
    onClick={eliminar}
    className="grid size-9 place-items-center rounded-full text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-300"
  >
    <Trash2 size={18}/>
  </button>
</div>}</div>
    {error && <p role="alert" className="mt-2 text-sm text-red-200">{error}</p>}
    {cargandoVisible || loadingGastos ? <p className="mt-3 text-sm">Cargando presupuesto…</p> : <>
      {montoVisible !== null ? <><p className="mt-2 text-xs text-white/80">{dinamicoVisible?'Dinámico según categorías':renovar?'Se renueva cada mes':'Límite de este mes'}</p><p className="mt-3 text-sm">{restante<0?'Te excediste por':'Te queda por gastar'}</p><strong className={`mt-1 block text-4xl font-bold tracking-tight tabular-nums ${restante<0?'text-[#FFADA1]':'text-white'}`}>{formatMoney(Math.abs(restante))}</strong><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/20"><div className="h-full rounded-full" style={{width:`${Math.max(0,Math.min(100,porcentaje))}%`,background:porcentaje>=100?'var(--gl-negative)':porcentaje>=75?'var(--gl-budget-warning)':'var(--gl-accent)'}}/></div><div className="mt-2 flex flex-wrap justify-between gap-2 text-xs"><span>Gastaste {formatMoney(gastos)} de {formatMoney(montoVisible)}</span><span>{porcentaje.toFixed(1)}%</span></div><div className="mt-3 border-t border-white/20 pt-3 text-xs">{dias?restante>0?`${formatMoney(restante/dias)} al día · ${dias} días incluyendo hoy`:'Sin margen disponible para gastar.':'Margen diario solo para el mes actual.'}</div></> : <div className="flex flex-col items-center gap-2 py-6 text-center">
  <span className="grid size-12 place-items-center rounded-full bg-[#DDF3E9] text-[#12634D]">
    <PiggyBank size={24}/>
  </span>

  <strong className="text-lg font-bold">
    {dinamicoVisible?'Sin límites por categoría':'Sin presupuesto'}
  </strong>

  <p className="text-sm text-white/80">
    {dinamicoVisible
      ? 'Añade límites por categoría para calcular el total.'
      : 'Define un límite mensual cuando lo necesites.'}
  </p>
</div>}
      {montoVisible===null && !dinamicoVisible && !editando && <button type="button" onClick={()=>{setValor('');setEditando(true)}} className="mt-4 w-full rounded-full bg-white px-4 py-3 text-sm font-semibold text-[#12634D]">Crear presupuesto</button>}
      {editando && !dinamicoVisible && <form onSubmit={guardar} className="mt-4 space-y-3"><label className="block text-sm">Límite mensual (S/)<input required type="number" min="0.01" max="9999999999.99" step="0.01" value={valor} onChange={e=>setValor(e.target.value)} className="mt-1 w-full rounded-xl border border-white/40 bg-white px-3 py-2 text-gray-900"/></label><div className="flex gap-2"><button disabled={guardando} className="flex-1 rounded-full bg-white p-2 text-sm font-semibold text-[#12634D] disabled:opacity-50">{guardando?'Guardando…':'Guardar'}</button><button type="button" disabled={guardando} onClick={()=>{setEditando(false);setError('')}} className="rounded-full border border-white/40 px-4 text-sm">Cancelar</button></div></form>}
    </>}
  </section>
  return <section className={compacto?"min-w-0":"min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"}>
    <div className="mb-4 flex items-center gap-3">{!compacto&&<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-gray-800 dark:text-brand-300"><PiggyBank size={21}/></span>}<div className="flex-1">{!compacto&&<h2 className="font-bold">Presupuesto mensual</h2>}<p className="text-xs text-gray-500 dark:text-gray-400">Controla tus gastos del periodo.</p></div>{!dinamico && !cargando && !editando && monto !== null && <div className="flex items-center gap-1">
  <button
    type="button"
    disabled={guardando}
    aria-label="Editar presupuesto"
    title="Editar presupuesto"
    onClick={()=>{setValor(String(monto));setEditando(true)}}
    className="rounded-lg p-2 text-brand-700 disabled:opacity-50 dark:text-brand-300"
  >
    <Pencil size={18}/>
  </button>

  <button
    type="button"
    disabled={guardando}
    aria-label="Eliminar presupuesto"
    title="Eliminar presupuesto"
    onClick={eliminar}
    className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950"
  >
    <Trash2 size={18}/>
  </button>
</div>}</div>
    {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
    {cargando || loadingGastos ? <p className="text-sm text-gray-500">Cargando presupuesto…</p> : <>
      {monto !== null && <><div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><p className="text-xs text-gray-500 dark:text-gray-400">Has gastado</p><strong className="text-lg">{formatMoney(gastos)}</strong></div><div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><p className="text-xs text-gray-500 dark:text-gray-400">{restante < 0 ? 'Excedido por' : 'Te queda'}</p><strong className={'text-lg '+(restante<0?'text-red-600 dark:text-red-400':'text-brand-700 dark:text-brand-300')}>{formatMoney(Math.abs(restante))}</strong></div></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full transition-all" style={{width:`${Math.max(0,Math.min(100,porcentaje))}%`,backgroundColor:porcentaje>=100?'var(--gl-negative)':porcentaje>=75?'var(--gl-budget-warning)':'var(--gl-accent)'}}/></div><div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-gray-500 dark:text-gray-400"><span>{porcentaje.toFixed(1)}% utilizado</span><span>Meta: {formatMoney(monto)}</span></div></>}
      {monto === null && !editando && !dinamico && <><p className="mb-3 text-sm text-gray-500 dark:text-gray-400">Define un límite para saber cuánto puedes gastar este mes.</p><button onClick={()=>{setValor('');setEditando(true)}} className="w-full rounded-xl bg-[#12634D] px-4 py-2.5 text-sm font-semibold text-white">Crear presupuesto</button></>}
      {dinamico && <p className="mt-3 text-xs text-gray-500">Total dinámico según categorías. <Link to="/presupuestos" className="underline">Ver límites</Link></p>}
      {editando && !dinamico && <form onSubmit={guardar} className="mt-4 space-y-3"><label className="block text-sm font-medium">Límite mensual (S/)<input required type="number" min="0.01" max="9999999999.99" step="0.01" value={valor} onChange={e=>setValor(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 bg-transparent p-3 dark:border-gray-700" /></label><div className="flex gap-2"><button disabled={guardando} type="submit" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#12634D] p-2.5 text-sm font-semibold text-white disabled:opacity-50"><Check size={16}/>{guardando?'Guardando…':'Guardar'}</button><button disabled={guardando} type="button" onClick={()=>{setEditando(false);setError('')}} className="flex items-center gap-2 rounded-xl border border-gray-200 p-2.5 text-sm dark:border-gray-700"><X size={16}/>Cancelar</button></div></form>}
    </>}
  </section>
}
