import {confirmDiscard} from '../lib/glacioDialog'
import GlacioSelect,{accountOption} from './GlacioSelect'
import CategorySelect from './CategorySelect'
import ModalOverlayPortal from './ModalOverlayPortal'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { ArrowDownLeft, ArrowUpRight, X } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useCategorias } from '../hooks/useCategorias'
import { getFechaLocal } from '../lib/formatters'

export default function MovimientoModal({ tipo, movimiento, fechaInicial, ocultarFecha, onClose, onSave }) {  
  const { categorias } = useCategorias()
  const { user } = useAuth()
  const [cuentas, setCuentas] = useState([])
  const [cuentaId, setCuentaId] = useState(movimiento?.cuenta_id || '')
  const [cargandoCuentas, setCargandoCuentas] = useState(true)
  const [errorCuentas, setErrorCuentas] = useState('')
  useEffect(() => {
    let activo = true
    if (!user?.id) { setCargandoCuentas(false); return }
    supabase.from('cuentas').select('id,nombre,activa,moneda,clase_tarjeta,tipo,color').eq('user_id',user.id).order('nombre').then(({data,error})=>{
      if (!activo) return
      if(error) setErrorCuentas(error.message)
      else setCuentas((data||[]).filter(c=>c.moneda==='PEN' && (c.activa || c.id===movimiento?.cuenta_id)))
      setCargandoCuentas(false)
    })
    return ()=>{activo=false}
  }, [user?.id,movimiento?.cuenta_id])
  const esEdicion = Boolean(movimiento)

  const [monto, setMonto] = useState(movimiento?.monto?.toString() ?? '')
  const [categoriaId, setCategoriaId] = useState(movimiento?.categoria_id ?? '')
  const [descripcion, setDescripcion] = useState(movimiento?.descripcion ?? '')
  const [comercio, setComercio] = useState(movimiento?.comercio ?? '')
  const [fecha, setFecha] = useState(
    movimiento?.fecha ?? fechaInicial ?? getFechaLocal()
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const categoriasFiltradas = categorias.filter(c => c.tipo === tipo && (c.id === movimiento?.categoria_id || (c.activa !== false && (!c.parent_id || categorias.some(p => p.id === c.parent_id && p.activa !== false)))))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!categoriasFiltradas.some(c=>c.id===categoriaId)) {setError('Selecciona una categoría disponible.');return}
    if (cargandoCuentas || (cuentaId && !cuentas.some(c=>c.id===cuentaId))) {setError("No se pudo verificar la cuenta."); return}
    setLoading(true)

    const { error } = await onSave({
      tipo,
      monto: parseFloat(monto),
      categoria_id: categoriaId || null,
      cuenta_id: cuentaId || null,
      descripcion,
      comercio: comercio.trim() || null,
      fecha,
    })

    setLoading(false)
    if (error) {
      setError(error.message)
    } else {
      onClose()
    }
  }

  const dirty = monto !== String(movimiento?.monto ?? '') || categoriaId !== (movimiento?.categoria_id ?? '') || cuentaId !== (movimiento?.cuenta_id || '') || descripcion !== (movimiento?.descripcion ?? '') || comercio !== (movimiento?.comercio ?? '') || fecha !== (movimiento?.fecha ?? fechaInicial ?? getFechaLocal())
  const requestClose = async () => { if (!loading && (!dirty || await confirmDiscard())) onClose() }
  const esIngreso = tipo === 'ingreso'

  return (
    <ModalOverlayPortal onBack={onClose} backBusy={loading} confirmBack={dirty}><div className="fixed inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center z-50 px-4 animate-fade-in">
      <div role="dialog" aria-modal="true" aria-labelledby="movement-title" className="mf-movement-modal animate-scale-in">
        <div className="flex items-center gap-3 mb-6">
          <span className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl shrink-0 ${
            esIngreso ? 'bg-brand-100 dark:bg-brand-900/40' : 'bg-red-100 dark:bg-red-900/40'
          }`}>
            {esIngreso ? <ArrowDownLeft/> : <ArrowUpRight/>}
          </span>
          <h2 id="movement-title" className="flex-1 text-xl font-bold tracking-tight">
            {esEdicion ? 'Editar' : 'Nuevo'} {esIngreso ? 'ingreso' : 'egreso'}
          </h2>
          <button type="button" aria-label="Cerrar" onClick={requestClose} disabled={loading} className="grid size-9 shrink-0 place-items-center rounded-full border border-gray-200 dark:border-gray-700"><X size={18}/></button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium">{esIngreso?'Cuenta de destino (opcional)':'Medio de pago (opcional)'}
            <GlacioSelect label={esIngreso?'Cuenta de destino':'Medio de pago'} value={cuentaId} disabled={cargandoCuentas} onChange={setCuentaId} options={[{value:'',label:'Sin cuenta asignada'},...cuentas.map(c=>({...accountOption(c),label:c.nombre+(!c.activa?' (Archivada)':'')})),...(cuentaId&&!cuentas.some(c=>c.id===cuentaId)?[{value:cuentaId,label:'Cuenta no disponible'}]:[])]} searchable={cuentas.length>5}/>
          </label>{errorCuentas&&<p className="text-xs text-red-500">{errorCuentas}</p>}
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Monto</span>
            <input
              type="number"
              step="0.01" min="0.01" inputMode="decimal"
              placeholder="S/ 0.00"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              required
              className="px-4 py-3.5 rounded-xl text-xl font-semibold border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-shadow"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Categoría</span>
            <CategorySelect categories={categoriasFiltradas} value={categoriaId} onChange={setCategoriaId} required className="px-4 py-3.5 rounded-xl text-base border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100"/>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Descripción (opcional)</span>
            <input
              type="text"
              placeholder={esIngreso?"Ej. Pago de sueldo":"Ej. Almuerzo con amigos"}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="px-4 py-3.5 rounded-xl text-base font-medium border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-shadow"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {tipo === 'egreso' ? 'Comercio (opcional)' : 'Origen del ingreso (opcional)'}
            <input type="text" maxLength={120} value={comercio} onChange={e=>setComercio(e.target.value)} placeholder={esIngreso?"Ej. Empresa, cliente…":"Ej. Supermercado, Uber…"} className="rounded-xl border border-gray-200 bg-transparent p-3 dark:border-gray-700" />
          </label>
          {!ocultarFecha && (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Fecha</span>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
                className="px-4 py-3.5 rounded-xl text-base font-medium border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-shadow"
              />
            </label>
          )}

          {error && <p className="text-red-500 dark:text-red-400 text-sm font-semibold">{error}</p>}

          <div className="flex gap-2.5 mt-1">
            <button
              type="button"
              onClick={requestClose}
              className="flex-1 py-3 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 active:scale-95 transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`mf-modal-submit flex-1 py-3 rounded-xl text-sm font-semibold transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100 shadow-sm ${
                ''
              }`}
            >
              {loading ? 'Guardando...' : esEdicion ? 'Guardar cambios' : esIngreso ? 'Guardar ingreso' : 'Guardar gasto'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalOverlayPortal>
  )
}
