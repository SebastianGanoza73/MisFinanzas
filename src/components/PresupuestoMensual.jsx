import { useEffect, useState } from 'react'
import { PiggyBank, Pencil, Check, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { formatMoney } from '../lib/formatters'

export default function PresupuestoMensual({ periodo, gastos, loadingGastos }) {
  const { user } = useAuth()
  const uid = user?.id
  const fecha = `${periodo}-01`
  const [monto, setMonto] = useState(null)
  const [valor, setValor] = useState('')
  const [editando, setEditando] = useState(false)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let activo = true
    setCargando(true); setMonto(null); setEditando(false); setError('')
    if (!uid) return () => { activo = false }
    supabase.from('presupuestos_mensuales').select('monto').eq('user_id', uid).eq('periodo', fecha).maybeSingle().then(({ data, error }) => {
      if (!activo) return
      if (error) setError('No se pudo cargar el presupuesto. Comprueba la conexión y la migración SQL.')
      else setMonto(data ? Number(data.monto) : null)
      setCargando(false)
    })
    return () => { activo = false }
  }, [uid, fecha])
  async function guardar(e) {
    e.preventDefault()
    const n = Number(valor)
    if (!uid || !Number.isFinite(n) || n <= 0 || n > 9999999999.99 || !/^\d+(\.\d{1,2})?$/.test(valor)) { setError('Ingresa un monto válido, con hasta dos decimales.'); return }
    setGuardando(true); setError('')
    try {
      const { error } = await supabase.from('presupuestos_mensuales').upsert({ user_id: uid, periodo: fecha, monto: n }, { onConflict: 'user_id,periodo' })
      if (error) throw error
      setMonto(n); setEditando(false)
    } catch (error) {
      console.error('Error al guardar presupuesto:', error)
      setError(error.message || 'No se pudo guardar el presupuesto.')
    }
    finally { setGuardando(false) }
  }
  const restante = monto === null ? 0 : monto - gastos
  const porcentaje = monto ? gastos / monto * 100 : 0
  return <section className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
    <div className="mb-4 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-gray-800 dark:text-brand-300"><PiggyBank size={21} /></span><div className="flex-1"><h2 className="font-bold">Presupuesto mensual</h2><p className="text-xs text-gray-500 dark:text-gray-400">Controla tus gastos del periodo.</p></div>{!cargando && !editando && monto !== null && <button aria-label="Editar presupuesto" onClick={() => { setValor(String(monto)); setEditando(true) }} className="rounded-lg p-2 text-brand-700 dark:text-brand-300"><Pencil size={18} /></button>}</div>
    {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
    {cargando || loadingGastos ? <p className="text-sm text-gray-500">Cargando presupuesto…</p> : <>
      {monto !== null && <><div className="grid grid-cols-2 gap-2"><div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><p className="text-xs text-gray-500 dark:text-gray-400">Has gastado</p><strong className="text-lg">{formatMoney(gastos)}</strong></div><div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800"><p className="text-xs text-gray-500 dark:text-gray-400">{restante < 0 ? 'Excedido por' : 'Te queda'}</p><strong className={'text-lg ' + (restante < 0 ? 'text-red-600 dark:text-red-400' : 'text-brand-700 dark:text-brand-300')}>{formatMoney(Math.abs(restante))}</strong></div></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, porcentaje))}%`, backgroundColor: porcentaje >= 100 ? '#DC4C4C' : porcentaje >= 80 ? '#D99A28' : '#2FB481' }} /></div><div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-gray-500 dark:text-gray-400"><span>{porcentaje.toFixed(1)}% utilizado</span><span>Meta: {formatMoney(monto)}</span></div></>}
      {monto === null && !editando && <><p className="mb-3 text-sm text-gray-500 dark:text-gray-400">Define un límite para saber cuánto puedes gastar este mes.</p><button onClick={() => { setValor(''); setEditando(true) }} className="w-full rounded-xl bg-[#12634D] px-4 py-2.5 text-sm font-semibold text-white">Crear presupuesto</button></>}
      {editando && <form onSubmit={guardar} className="mt-4 space-y-3"><label className="block text-sm font-medium">Límite mensual (S/)<input required type="number" min="0.01" max="9999999999.99" step="0.01" value={valor} onChange={e => setValor(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 bg-transparent p-3 dark:border-gray-700" /></label><div className="flex gap-2"><button disabled={guardando} type="submit" className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#12634D] p-2.5 text-sm font-semibold text-white disabled:opacity-50"><Check size={16} />{guardando ? 'Guardando…' : 'Guardar'}</button><button disabled={guardando} type="button" onClick={() => { setEditando(false); setError('') }} className="flex items-center gap-2 rounded-xl border border-gray-200 p-2.5 text-sm dark:border-gray-700"><X size={16} />Cancelar</button></div></form>}
    </>}
  </section>
}
