
import { useState, useEffect } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  CalendarDays,
  Tags,
  X,
  Check,
  Info
} from 'lucide-react'

import { useCategorias } from '../hooks/useCategorias'
import { getFechaLocal } from '../lib/formatters'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

const inputClass = `
  w-full rounded-xl border border-gray-200
  bg-gray-50 px-4 py-3 text-sm
  text-gray-900 outline-none
  transition-colors focus:border-emerald-600
  dark:border-gray-700 dark:bg-gray-800
  dark:text-gray-100
`

export default function MovimientoModal({
  tipo,
  movimiento,
  fechaInicial,
  ocultarFecha,
  onClose,
  onSave
}) {
  const { categorias } = useCategorias()
  const { user } = useAuth()

  const esEdicion = Boolean(movimiento)
  const esIngreso = tipo === 'ingreso'

  const [monto, setMonto] = useState(
    movimiento?.monto?.toString() ?? ''
  )

  const [categoriaId, setCategoriaId] = useState(
    movimiento?.categoria_id ?? ''
  )

  const [cuentaId, setCuentaId] = useState(
    movimiento?.cuenta_id ?? ''
  )

  const [descripcion, setDescripcion] = useState(
    movimiento?.descripcion ?? ''
  )

  const [fecha, setFecha] = useState(
    movimiento?.fecha ?? fechaInicial ?? getFechaLocal()
  )

  const [cuentas, setCuentas] = useState([])
  const [cargandoCuentas, setCargandoCuentas] = useState(true)
  const [errorCuentas, setErrorCuentas] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const categoriasFiltradas = categorias.filter(
    c => c.tipo === tipo
  )

  useEffect(() => {
    let activo = true

    async function cargarCuentas() {
      if (!user?.id) {
        setCargandoCuentas(false)
        return
      }

      setCargandoCuentas(true)
      setErrorCuentas('')

      try {
        const { data, error } = await supabase
          .from('cuentas_saldos')
          .select('id, nombre, entidad, moneda, saldo_actual, activa')
          .eq('user_id', user.id)
          .order('nombre', { ascending: true })

        if (error) throw error

        if (activo) {
          setCuentas(data || [])
        }
      } catch (error) {
        if (activo) {
          setErrorCuentas(
            error.message || 'No se pudieron cargar las cuentas.'
          )
        }
      } finally {
        if (activo) {
          setCargandoCuentas(false)
        }
      }
    }

    cargarCuentas()

    return () => {
      activo = false
    }
  }, [user?.id])

  const cuentasDisponibles = cuentas.filter(
    cuenta =>
      cuenta.moneda === 'PEN' &&
      (cuenta.activa || cuenta.id === movimiento?.cuenta_id)
  )

  const cuentaSeleccionada = cuentas.find(
    cuenta => cuenta.id === cuentaId
  )

  function formatearDinero(valor) {
    return new Intl.NumberFormat('es-PE', {
      style: 'currency',
      currency: 'PEN'
    }).format(Number(valor || 0))
  }

  let saldoProyectado = null

  if (cuentaSeleccionada && monto !== '') {
    let saldo = Number(cuentaSeleccionada.saldo_actual || 0)

    // Si estamos editando un movimiento de la misma cuenta,
    // primero revertimos su efecto anterior para no duplicarlo.
    if (
      esEdicion &&
      movimiento.cuenta_id === cuentaId
    ) {
      const montoAnterior = Number(movimiento.monto || 0)

      saldo += movimiento.tipo === 'ingreso'
        ? -montoAnterior
        : montoAnterior
    }

    saldoProyectado = saldo + (
      esIngreso ? Number(monto) : -Number(monto)
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()

    if (loading) return

    setError('')

    const montoNumerico = Number(monto)

    if (
      !Number.isFinite(montoNumerico) ||
      montoNumerico <= 0
    ) {
      setError('Introduce un monto mayor a cero.')
      return
    }

    if (!categoriaId) {
      setError('Selecciona una categoría.')
      return
    }

    if (!fecha) {
      setError('Selecciona una fecha válida.')
      return
    }

    if (cuentaId) {
      if (!cuentaSeleccionada) {
        setError('No se pudo verificar la cuenta seleccionada.')
        return
      }

      if (cuentaSeleccionada.moneda !== 'PEN') {
        setError('Por ahora solo se admiten movimientos en soles.')
        return
      }

      if (
        !cuentaSeleccionada.activa &&
        cuentaId !== movimiento?.cuenta_id
      ) {
        setError('La cuenta seleccionada está archivada.')
        return
      }
    }

    setLoading(true)

    try {
      const resultado = await onSave({
        tipo,
        monto: montoNumerico,
        categoria_id: categoriaId,
        cuenta_id: cuentaId || null,
        descripcion: descripcion.trim(),
        fecha
      })

      if (resultado?.error) {
        throw resultado.error
      }

      onClose()
    } catch (error) {
      setError(
        error.message || 'No se pudo guardar el movimiento.'
      )
    } finally {
      setLoading(false)
    }
  }

  const TipoIcon = esIngreso
    ? ArrowDownLeft
    : ArrowUpRight

  return (
    <div
      className="
        fixed inset-0 z-50 flex items-center
        justify-center overflow-y-auto
        bg-black/45 px-4 py-6 backdrop-blur-sm
      "
    >

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-movimiento"
        className="
          max-h-[90dvh] w-full max-w-md
          overflow-y-auto rounded-[24px]
          bg-white p-6 shadow-xl
          dark:bg-gray-900
        "
      >

        {/* Encabezado */}

        <div className="mb-6 flex items-center gap-3">

          <div
            className={`grid size-12 shrink-0 place-items-center rounded-2xl ${
              esIngreso
                ? 'bg-emerald-50 text-[#12634D] dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400'
            }`}
          >
            <TipoIcon size={25} strokeWidth={1.7} />
          </div>

          <div className="flex-1">

            <h2
              id="titulo-movimiento"
              className="text-xl font-bold text-gray-900 dark:text-gray-100"
            >
              {esEdicion ? 'Editar' : 'Nuevo'}{' '}
              {esIngreso ? 'ingreso' : 'egreso'}
            </h2>

            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Organiza tus movimientos financieros.
            </p>

          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Cerrar"
            className="rounded-full bg-gray-100 p-2 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
          >
            <X size={18} strokeWidth={1.7} />
          </button>

        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Monto */}

          <label className="block space-y-2">

            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              Monto
            </span>

            <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-4 dark:border-gray-700 dark:bg-gray-800">

              <span className="text-xl font-semibold text-gray-400">
                S/
              </span>

              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={monto}
                onChange={e => setMonto(e.target.value)}
                required
                autoFocus
                className="
                  w-full min-w-0 bg-transparent
                  text-3xl font-bold tracking-tight
                  text-gray-900 outline-none
                  dark:text-gray-100
                "
              />

            </div>

          </label>

          {/* Cuenta */}

          <label className="block space-y-2">

            <span className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300">
              <Wallet size={16} strokeWidth={1.7} />
              {esIngreso ? 'Cuenta de destino' : 'Método de pago'}
            </span>

            <select
              className={inputClass}
              value={cuentaId}
              disabled={cargandoCuentas}
              onChange={e => setCuentaId(e.target.value)}
            >

              <option value="">
                {cargandoCuentas
                  ? 'Cargando cuentas...'
                  : 'Sin cuenta asignada'}
              </option>

              {cuentasDisponibles.map(cuenta => (
                <option
                  key={cuenta.id}
                  value={cuenta.id}
                >
                  {cuenta.nombre}
                  {!cuenta.activa ? ' (Archivada)' : ''}
                  {' — '}
                  {formatearDinero(cuenta.saldo_actual)}
                </option>
              ))}

            </select>

          </label>

          {errorCuentas && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {errorCuentas}
            </p>
          )}

          {!cargandoCuentas &&
            !errorCuentas &&
            cuentasDisponibles.length === 0 && (

              <div className="flex items-start gap-2 rounded-xl bg-gray-50 p-3 text-xs text-gray-500 dark:bg-gray-800 dark:text-gray-400">

                <Info size={16} className="shrink-0" />

                Puedes crear una cuenta desde Mi dinero.

              </div>

          )}

          {cuentaSeleccionada && (
            <div className="space-y-2 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">

              <div className="flex justify-between gap-3 text-xs">

                <span className="text-gray-600 dark:text-gray-400">
                  Saldo registrado
                </span>

                <span className="font-semibold text-[#12634D] dark:text-emerald-300">
                  {formatearDinero(cuentaSeleccionada.saldo_actual)}
                </span>

              </div>

              {saldoProyectado !== null &&
                Number.isFinite(saldoProyectado) && (

                  <div className="flex justify-between gap-3 border-t border-emerald-200/60 pt-2 text-sm dark:border-emerald-800">

                    <span className="text-gray-600 dark:text-gray-400">
                      Saldo después de guardar
                    </span>

                    <span className={`font-bold ${
                      saldoProyectado < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-[#12634D] dark:text-emerald-300'
                    }`}>
                      {formatearDinero(saldoProyectado)}
                    </span>

                  </div>

              )}

              {saldoProyectado !== null &&
                saldoProyectado < 0 && (

                  <p className="text-xs text-red-600 dark:text-red-400">
                    Este movimiento dejará la cuenta con saldo negativo.
                  </p>

              )}

            </div>
          )}

          {/* Categoría */}

          <label className="block space-y-2">

            <span className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300">
              <Tags size={16} strokeWidth={1.7} />
              Categoría
            </span>

            <select
              className={inputClass}
              value={categoriaId}
              onChange={e => setCategoriaId(e.target.value)}
              required
            >

              <option value="">
                Selecciona una categoría
              </option>

              {categoriasFiltradas.map(categoria => (
                <option
                  key={categoria.id}
                  value={categoria.id}
                >
                  {categoria.nombre}
                </option>
              ))}

            </select>

          </label>

          {/* Descripción */}

          <label className="block space-y-2">

            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              Descripción
              <span className="ml-1 font-normal text-gray-400">
                (Opcional)
              </span>
            </span>

            <input
              type="text"
              className={inputClass}
              placeholder="Ej. Almuerzo con amigos"
              value={descripcion}
              onChange={e => setDescripcion(e.target.value)}
            />

          </label>

          {/* Fecha */}

          {!ocultarFecha && (
            <label className="block space-y-2">

              <span className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300">
                <CalendarDays size={16} strokeWidth={1.7} />
                Fecha
              </span>

              <input
                type="date"
                className={inputClass}
                value={fecha}
                onChange={e => setFecha(e.target.value)}
                required
              />

            </label>
          )}

          {esEdicion &&
            !movimiento.cuenta_id &&
            cuentaId && (

              <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">

                <Info size={17} className="shrink-0" />

                Asigna este movimiento solamente si su monto
                no está incluido en el saldo inicial de la cuenta.

              </div>

          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400"
            >
              {error}
            </p>
          )}

          {/* Acciones */}

          <div className="flex gap-3 pt-2">

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="
                flex-1 rounded-xl border
                border-gray-200 py-3 text-sm
                font-semibold text-gray-600
                hover:bg-gray-50
                dark:border-gray-700
                dark:text-gray-300
                dark:hover:bg-gray-800
              "
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={loading || cargandoCuentas}
              className="
                flex flex-1 items-center
                justify-center gap-2 rounded-xl
                bg-[#12634D] py-3 text-sm
                font-semibold text-white
                hover:bg-[#0E503E]
                disabled:opacity-50
              "
            >

              <Check size={18} strokeWidth={1.7} />

              {loading
                ? 'Guardando...'
                : esEdicion
                  ? 'Guardar cambios'
                  : 'Guardar'}

            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
