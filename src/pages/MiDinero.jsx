
import { useState, useEffect, useCallback } from 'react'
import {
  Wallet,
  Smartphone,
  CreditCard,
  Landmark,
  Banknote,
  Plus,
  Pencil,
  Archive,
  RotateCcw,
  X,
  Check,
  RefreshCw,
  Info
} from 'lucide-react'

import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

const entidades = [
  { nombre: 'Yape', tipo: 'billetera', color: '#742284', icono: 'smartphone' },
  { nombre: 'Plin', tipo: 'billetera', color: '#008C96', icono: 'smartphone' },
  { nombre: 'BCP', tipo: 'debito', color: '#173F85', icono: 'card' },
  { nombre: 'Interbank', tipo: 'debito', color: '#008C53', icono: 'card' },
  { nombre: 'BBVA', tipo: 'debito', color: '#004481', icono: 'card' },
  { nombre: 'Scotiabank', tipo: 'debito', color: '#C51D29', icono: 'card' },
  { nombre: 'Efectivo', tipo: 'efectivo', color: '#203B40', icono: 'cash' },
  { nombre: 'Otros', tipo: 'otros', color: '#64748B', icono: 'wallet' }
]

const tipos = {
  efectivo: 'Efectivo',
  billetera: 'Billetera digital',
  debito: 'Cuenta de débito',
  ahorros: 'Cuenta de ahorros',
  otros: 'Otra cuenta'
}

const iconos = {
  smartphone: Smartphone,
  card: CreditCard,
  cash: Banknote,
  bank: Landmark,
  wallet: Wallet
}

const formularioInicial = {
  nombre: 'Efectivo',
  entidad: 'Efectivo',
  tipo: 'efectivo',
  moneda: 'PEN',
  saldo_inicial: '',
  color: '#203B40',
  icono: 'cash'
}

const cardClass = `
  rounded-[20px] border border-gray-200
  bg-white p-5 shadow-sm
  dark:border-gray-800 dark:bg-gray-900
`

const inputClass = `
  w-full rounded-xl border border-gray-200
  bg-white px-3 py-3 text-sm outline-none
  focus:border-emerald-600
  dark:border-gray-700 dark:bg-gray-800
  dark:text-white
`

function dinero(monto, moneda = 'PEN') {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: moneda,
    minimumFractionDigits: 2
  }).format(Number(monto || 0))
}

export default function MiDinero() {
  const { user } = useAuth()
  const uid = user?.id

  const [cuentas, setCuentas] = useState([])
  const [loading, setLoading] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [errorModal, setErrorModal] = useState('')
  const [modal, setModal] = useState(false)
  const [editando, setEditando] = useState(null)
  const [mostrarArchivadas, setMostrarArchivadas] = useState(false)
  const [form, setForm] = useState({ ...formularioInicial })

  const cargarCuentas = useCallback(async () => {
    if (!uid) return

    setLoading(true)
    setError('')

    try {
      const { data, error } = await supabase
        .from('cuentas_saldos')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: true })

      if (error) throw error

      setCuentas(data || [])
    } catch (error) {
      setError(error.message || 'No se pudieron cargar las cuentas.')
    } finally {
      setLoading(false)
    }
  }, [uid])

  useEffect(() => {
    cargarCuentas()
  }, [cargarCuentas])

  const activas = cuentas.filter(c => c.activa)
  const archivadas = cuentas.filter(c => !c.activa)

  const saldoSoles = activas
    .filter(c => c.moneda === 'PEN')
    .reduce((total, c) => total + Number(c.saldo_actual || 0), 0)

  const saldoDolares = activas
    .filter(c => c.moneda === 'USD')
    .reduce((total, c) => total + Number(c.saldo_actual || 0), 0)

  function cambiarCampo(campo, valor) {
    setForm(anterior => ({
      ...anterior,
      [campo]: valor
    }))
  }

  function seleccionarEntidad(entidad) {
    setForm(anterior => ({
      ...anterior,
      nombre: entidad.nombre === 'Otros' ? '' : entidad.nombre,
      entidad: entidad.nombre,
      tipo: entidad.tipo,
      color: entidad.color,
      icono: entidad.icono
    }))
  }

  function nuevaCuenta() {
    setEditando(null)
    setErrorModal('')
    setForm({ ...formularioInicial })
    setModal(true)
  }

  function editarCuenta(cuenta) {
    setEditando(cuenta.id)
    setErrorModal('')

    setForm({
      nombre: cuenta.nombre,
      entidad: cuenta.entidad || 'Otros',
      tipo: cuenta.tipo,
      moneda: cuenta.moneda,
      saldo_inicial: String(cuenta.saldo_inicial),
      color: cuenta.color,
      icono: cuenta.icono
    })

    setModal(true)
  }

  async function guardarCuenta(e) {
    e.preventDefault()

    if (!uid || guardando) return

    setErrorModal('')

    const saldo = Number(form.saldo_inicial)

    if (!form.nombre.trim()) {
      setErrorModal('Introduce un nombre para tu cuenta.')
      return
    }

    if (
      form.saldo_inicial.trim() === '' ||
      !Number.isFinite(saldo) ||
      saldo < 0 ||
      saldo > 999999999999.99
    ) {
      setErrorModal('Introduce un saldo inicial válido.')
      return
    }

    const datos = {
      nombre: form.nombre.trim(),
      entidad: form.entidad,
      tipo: form.tipo,
      moneda: form.moneda,
      saldo_inicial: saldo,
      color: form.color,
      icono: form.icono
    }

    setGuardando(true)

    try {
      if (editando) {
        delete datos.moneda

        const { error } = await supabase
          .from('cuentas')
          .update(datos)
          .eq('id', editando)
          .eq('user_id', uid)
          .select('id')
          .single()

        if (error) throw error
      } else {
        const { error } = await supabase
          .from('cuentas')
          .insert({
            ...datos,
            user_id: uid
          })

        if (error) throw error
      }

      setModal(false)
      await cargarCuentas()

    } catch (error) {
      setErrorModal(error.message || 'No se pudo guardar la cuenta.')
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarEstado(cuenta) {
    if (!uid) return

    const mensaje = cuenta.activa
      ? `¿Archivar ${cuenta.nombre}? Sus movimientos se conservarán.`
      : `¿Restaurar ${cuenta.nombre}?`

    if (!window.confirm(mensaje)) return

    setError('')

    try {
      const { error } = await supabase
        .from('cuentas')
        .update({ activa: !cuenta.activa })
        .eq('id', cuenta.id)
        .eq('user_id', uid)
        .select('id')
        .single()

      if (error) throw error

      await cargarCuentas()
    } catch (error) {
      setError(error.message || 'No se pudo actualizar la cuenta.')
    }
  }

  function renderCuenta(cuenta) {
    const Icon = iconos[cuenta.icono] || Wallet

    return (
      <div key={cuenta.id} className={`${cardClass} min-w-0 space-y-4`}>

        <div
          className="relative overflow-hidden rounded-2xl p-5 text-white"
          style={{ backgroundColor: cuenta.color }}
        >

          <div className="absolute -right-10 -top-10 size-40 rounded-full bg-white/5" />

          <div className="relative flex items-start justify-between gap-3">

            <div className="min-w-0">
              <h3 className="break-words text-lg font-bold">
                {cuenta.nombre}
              </h3>

              <p className="mt-1 text-xs uppercase tracking-wider text-white/80">
                {tipos[cuenta.tipo]}
              </p>
            </div>

            <Icon size={23} strokeWidth={1.6} />

          </div>

          <div className="relative mt-7">
            <p className="text-xs text-white/75">
              Saldo registrado
            </p>

            <p className="mt-1 break-words text-3xl font-bold tracking-tight">
              {dinero(cuenta.saldo_actual, cuenta.moneda)}
            </p>
          </div>

          <div className="relative mt-5 flex items-center justify-between">

            <span className="text-xs text-white/80">
              {cuenta.entidad}
            </span>

            <span className="rounded-full bg-white/15 px-3 py-1 text-xs">
              {cuenta.moneda}
            </span>

          </div>

        </div>

        <div className="grid grid-cols-2 gap-3">

          <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Ingresos
            </p>

            <p className="mt-1 break-words font-semibold text-emerald-700 dark:text-emerald-400">
              {dinero(cuenta.total_ingresos, cuenta.moneda)}
            </p>
          </div>

          <div className="rounded-xl bg-gray-50 p-3 dark:bg-gray-800">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Egresos
            </p>

            <p className="mt-1 break-words font-semibold text-red-600 dark:text-red-400">
              {dinero(cuenta.total_egresos, cuenta.moneda)}
            </p>
          </div>

        </div>

        <div className="flex gap-2">

          <button
            onClick={() => editarCuenta(cuenta)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gray-200 py-2.5 text-sm hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
          >
            <Pencil size={16} strokeWidth={1.65} />
            Editar
          </button>

          <button
            onClick={() => cambiarEstado(cuenta)}
            className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-3 py-2.5 text-sm hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
          >
            {cuenta.activa
              ? <Archive size={16} strokeWidth={1.65} />
              : <RotateCcw size={16} strokeWidth={1.65} />
            }

            {cuenta.activa ? 'Archivar' : 'Restaurar'}
          </button>

        </div>

      </div>
    )
  }

  return (
    <div className="space-y-6 text-gray-900 dark:text-gray-100">

      {/* Encabezado */}

      <section className="rounded-[24px] bg-[#12634D] p-5 text-white dark:bg-[#153E35] sm:p-7">

        <div className="flex items-center justify-between gap-4">

          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Mi dinero
            </h1>

            <p className="mt-1 text-sm text-white/75">
              Todas tus cuentas en un solo lugar.
            </p>
          </div>

          <button
            onClick={cargarCuentas}
            disabled={loading}
            aria-label="Actualizar cuentas"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-[#DDF3E9] text-[#12634D] disabled:opacity-50"
          >
            <RefreshCw
              size={18}
              strokeWidth={1.65}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">

          <div className="rounded-2xl border border-white/20 bg-white/10 p-5">

            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">
                Saldo en soles
              </p>

              <div className="grid size-9 place-items-center rounded-full bg-[#DDF3E9] text-[#12634D]">
                <Wallet size={19} strokeWidth={1.65} />
              </div>
            </div>

            <p className="mt-4 break-words text-3xl font-bold tracking-tight">
              {loading ? '...' : error ? '—' : dinero(saldoSoles)}
            </p>

            <p className="mt-2 text-xs text-white/75">
              Cuentas activas en PEN
            </p>

          </div>

          <div className="rounded-2xl border border-white/20 bg-white/10 p-5">

            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">
                Saldo en dólares
              </p>

              <div className="grid size-9 place-items-center rounded-full bg-[#DDF3E9] text-[#12634D]">
                <Landmark size={19} strokeWidth={1.65} />
              </div>
            </div>

            <p className="mt-4 break-words text-3xl font-bold tracking-tight">
              {loading ? '...' : error ? '—' : dinero(saldoDolares, 'USD')}
            </p>

            <p className="mt-2 text-xs text-white/75">
              Cuentas activas en USD
            </p>

          </div>

        </div>

      </section>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Cuentas */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>
          <h2 className="text-lg font-bold">
            Mis cuentas
          </h2>

          <p className="text-sm text-gray-500 dark:text-gray-400">
            {activas.length} cuentas activas
          </p>
        </div>

        <button
          onClick={nuevaCuenta}
          className="flex items-center gap-2 rounded-xl bg-[#12634D] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0E503E]"
        >
          <Plus size={18} strokeWidth={1.7} />
          Añadir cuenta
        </button>

      </div>

      {loading ? (
        <div className={`${cardClass} text-center text-sm text-gray-500`}>
          Cargando tus cuentas...
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

          {activas.map(renderCuenta)}

          <button
            onClick={nuevaCuenta}
            className="flex min-h-[250px] flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-emerald-200 bg-white/40 p-6 transition-colors hover:bg-emerald-50 dark:border-emerald-900 dark:bg-gray-900/40 dark:hover:bg-emerald-950/30"
          >

            <div className="grid size-12 place-items-center rounded-full bg-emerald-100 text-[#12634D] dark:bg-emerald-900 dark:text-emerald-300">
              <Plus size={26} strokeWidth={1.65} />
            </div>

            <span className="font-semibold">
              Añadir cuenta
            </span>

            <span className="text-center text-sm text-gray-500 dark:text-gray-400">
              Bancos, billeteras digitales o efectivo.
            </span>

          </button>

        </div>
      )}

      {/* Información */}

      <div className={`${cardClass} flex items-start gap-3`}>

        <Info size={20} className="shrink-0 text-emerald-600" strokeWidth={1.65} />

        <div className="space-y-2 text-sm text-gray-500 dark:text-gray-400">

          <p>
            Los saldos se calculan a partir del saldo inicial,
            los ingresos, egresos y transferencias registrados.
            No representan una consulta directa a tu banco.
          </p>

          <p>
            Los movimientos sin una cuenta asignada no se
            incluyen en estos saldos.
          </p>

        </div>

      </div>

      {/* Archivadas */}

      {archivadas.length > 0 && (
        <section className="space-y-4">

          <button
            onClick={() => setMostrarArchivadas(v => !v)}
            className="text-sm font-medium text-gray-500 hover:text-emerald-700 dark:text-gray-400"
          >
            {mostrarArchivadas ? 'Ocultar' : 'Ver'} cuentas archivadas
            ({archivadas.length})
          </button>

          {mostrarArchivadas && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {archivadas.map(renderCuenta)}
            </div>
          )}

        </section>
      )}

      {/* Modal */}

      {modal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm">

          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-cuenta"
            onSubmit={guardarCuenta}
            className="max-h-[90dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-[24px] bg-white p-6 shadow-xl dark:bg-gray-900"
          >

            <div className="flex items-start justify-between gap-4">

              <div>
                <h2 id="titulo-cuenta" className="text-xl font-bold">
                  {editando ? 'Editar cuenta' : 'Nueva cuenta'}
                </h2>

                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Personaliza tu cuenta o billetera.
                </p>
              </div>

              <button
                type="button"
                aria-label="Cerrar"
                disabled={guardando}
                onClick={() => setModal(false)}
                className="rounded-full bg-gray-100 p-2 dark:bg-gray-800"
              >
                <X size={18} />
              </button>

            </div>

            {errorModal && (
              <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
                {errorModal}
              </div>
            )}

            <div className="space-y-2">

              <p className="text-sm font-medium">
                Selecciona una entidad
              </p>

              <div className="grid grid-cols-4 gap-2">

                {entidades.map(entidad => {
                  const Icon = iconos[entidad.icono] || Wallet

                  return (
                    <button
                      key={entidad.nombre}
                      type="button"
                      onClick={() => seleccionarEntidad(entidad)}
                      className={`flex min-w-0 flex-col items-center gap-2 rounded-xl border p-2 transition-colors ${
                        form.entidad === entidad.nombre
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950'
                          : 'border-gray-200 dark:border-gray-700'
                      }`}
                    >

                      <div
                        className="grid size-10 place-items-center rounded-xl text-white"
                        style={{ backgroundColor: entidad.color }}
                      >
                        <Icon size={21} strokeWidth={1.65} />
                      </div>

                      <span className="text-center text-[10px]">
                        {entidad.nombre}
                      </span>

                    </button>
                  )
                })}

              </div>

            </div>

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Nombre de la cuenta
              </span>

              <input
                className={inputClass}
                value={form.nombre}
                onChange={e => cambiarCampo('nombre', e.target.value)}
                placeholder="Ej. Mi cuenta de sueldo"
                maxLength={60}
                required
              />

            </label>

            <div className="grid grid-cols-2 gap-3">

              <label className="space-y-2">

                <span className="text-sm font-medium">
                  Tipo de cuenta
                </span>

                <select
                  className={inputClass}
                  value={form.tipo}
                  onChange={e => cambiarCampo('tipo', e.target.value)}
                >
                  {Object.entries(tipos).map(([valor, nombre]) => (
                    <option key={valor} value={valor}>
                      {nombre}
                    </option>
                  ))}
                </select>

              </label>

              <label className="space-y-2">

                <span className="text-sm font-medium">
                  Moneda
                </span>

                <select
                  className={inputClass}
                  value={form.moneda}
                  disabled={Boolean(editando)}
                  onChange={e => cambiarCampo('moneda', e.target.value)}
                >
                  <option value="PEN">Soles (PEN)</option>
                  <option value="USD">Dólares (USD)</option>
                </select>

              </label>

            </div>

            <label className="block space-y-2">

              <span className="text-sm font-medium">
                Saldo inicial ({form.moneda})
              </span>

              <input
                type="number"
                min="0"
                step="0.01"
                max="999999999999.99"
                className={inputClass}
                value={form.saldo_inicial}
                onChange={e => cambiarCampo('saldo_inicial', e.target.value)}
                placeholder="0.00"
                required
              />

              <span className="block text-xs text-gray-500 dark:text-gray-400">
                {editando
                  ? 'Modificar el saldo inicial ajustará el saldo calculado.'
                  : 'Introduce el dinero disponible al comenzar a registrar esta cuenta.'}
              </span>

            </label>

            <div className="flex items-center justify-between">

              <label htmlFor="color-cuenta" className="text-sm font-medium">
                Color de la tarjeta
              </label>

              <input
                id="color-cuenta"
                type="color"
                value={form.color}
                onChange={e => cambiarCampo('color', e.target.value)}
                className="h-9 w-14 cursor-pointer rounded-lg"
              />

            </div>

            <div className="flex gap-3 pt-2">

              <button
                type="button"
                disabled={guardando}
                onClick={() => setModal(false)}
                className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-medium dark:border-gray-700"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={guardando}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#12634D] py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Check size={17} />

                {guardando
                  ? 'Guardando...'
                  : editando
                    ? 'Guardar cambios'
                    : 'Crear cuenta'}
              </button>

            </div>

          </form>

        </div>
      )}

    </div>
  )
}
