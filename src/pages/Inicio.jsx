import Header from '../components/Header'
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useMovimientos } from '../hooks/useMovimientos'
import MovimientoModal from '../components/MovimientoModal'
import MovimientoAcciones from '../components/MovimientoAcciones'
import ConfirmModal from '../components/ConfirmModal'
import { formatFecha, formatMoney } from '../lib/formatters'

export default function Inicio() {
  const { movimientos, loading, addMovimiento, updateMovimiento, deleteMovimiento } = useMovimientos()
  const [modalTipo, setModalTipo] = useState(null)
  const [seleccionado, setSeleccionado] = useState(null)
  const [editando, setEditando] = useState(null)
  const [borrando, setBorrando] = useState(null)

  const { balance, ingresosMes, egresosMes } = useMemo(() => {
    const now = new Date()
    const mesActual = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    let ingresosMes = 0
    let egresosMes = 0
    let balance = 0

    movimientos.forEach((m) => {
      const esDelMes = m.fecha?.slice(0, 7) === mesActual
      
      if (m.tipo === 'ingreso') {
        balance += Number(m.monto)
        if (esDelMes) ingresosMes += Number(m.monto)
      } else {
        balance -= Number(m.monto)
        if (esDelMes) egresosMes += Number(m.monto)
      }
    })

    return { balance, ingresosMes, egresosMes }
  }, [movimientos])

  const confirmarBorrado = async () => {
    await deleteMovimiento(borrando.id)
    setBorrando(null)
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-5">
      <section className="-mx-4 -mt-4 rounded-b-[2rem] bg-[#126840] px-5 pt-4 pb-6 text-white sm:mx-0 sm:mt-0 sm:rounded-3xl sm:p-7">
        <Header portada />
        <div className="mt-5 grid gap-3 sm:grid-cols-[1.3fr_1fr_1fr]">
          <div className="rounded-2xl border border-white/20 bg-white/8 p-4">
            <p className="text-sm font-semibold text-green-50">Saldo acumulado</p>
            <p className="mt-2 break-words text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">{formatMoney(balance)}</p>
            <p className="mt-2 text-xs text-green-100">{new Date().toLocaleDateString('es-PE', {day: 'numeric', month: 'long', year: 'numeric'})}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            {[['Ingresos del mes', ingresosMes], ['Egresos del mes', egresosMes]].map(([label, monto]) => (
              <div key={label} className="min-w-0 rounded-2xl border border-white/20 bg-white/8 p-4">
                <p className="text-sm text-green-50">{label}</p>
                <p className="mt-2 break-words text-xl font-bold tabular-nums sm:text-2xl">{formatMoney(monto)}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => setModalTipo('ingreso')} className="flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-green-900"><ArrowDownLeft size={17} />Nuevo ingreso</button>
          <button onClick={() => setModalTipo('egreso')} className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/50 px-4 text-sm font-semibold"><ArrowUpRight size={17} />Nuevo egreso</button>
        </div>
      </section>

      <section className="min-w-0 rounded-3xl border border-black/5 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-gray-900">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-bold">Últimos movimientos</h2>
          <Link to="/historial" className="text-sm font-semibold text-brand-700 dark:text-brand-300">Ver todos</Link>
        </div>
        {loading ? (
          <p className="text-gray-500 dark:text-gray-400 text-sm">Cargando...</p>
        ) : movimientos.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Aún no tienes movimientos registrados.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
            {movimientos.slice(0, 10).map((m) => (
              <button
                key={m.id}
                onClick={() => setSeleccionado(m)}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-center gap-2 py-3 text-left hover:bg-brand-50 dark:hover:bg-gray-800"
              >
                <div className="flex min-w-0 items-center gap-2 break-words">
                  <span className="text-xl bg-gray-100 dark:bg-gray-800 w-10 h-10 rounded-full flex items-center justify-center shrink-0">{m.categorias?.icono ?? '💰'}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                      {m.categorias?.nombre ?? 'Sin categoría'}
                    </p>
                    {m.descripcion && (
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {m.descripcion}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex min-w-0 flex-col items-end gap-0.5 break-words text-right">
                  <p
                    className={`text-base font-bold ${
                      m.tipo === 'ingreso' ? 'text-brand-600 dark:text-brand-400' : 'text-loss-600 dark:text-loss-400'
                    }`}
                  >
                    {m.tipo === 'ingreso' ? '+' : '−'} {formatMoney(Number(m.monto))}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {formatFecha(m.fecha)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
      {modalTipo && (
        <MovimientoModal
          tipo={modalTipo}
          onClose={() => setModalTipo(null)}
          onSave={addMovimiento}
        />
      )}

      {seleccionado && (
        <MovimientoAcciones
          movimiento={seleccionado}
          onClose={() => setSeleccionado(null)}
          onEdit={() => {
            setEditando(seleccionado)
            setSeleccionado(null)
          }}
          onDelete={() => {
            setBorrando(seleccionado)
            setSeleccionado(null)
          }}
        />
      )}

      {editando && (
        <MovimientoModal
          tipo={editando.tipo}
          movimiento={editando}
          onClose={() => setEditando(null)}
          onSave={(cambios) => updateMovimiento(editando.id, cambios)}
        />
      )}

      {borrando && (
        <ConfirmModal
          title="Eliminar movimiento"
          message={`¿Seguro que quieres eliminar "${borrando.categorias?.nombre ?? 'este movimiento'}" por ${formatMoney(borrando.monto)}?`}
          onConfirm={confirmarBorrado}
          onCancel={() => setBorrando(null)}
        />
      )}
    </div>
  )
}
