import { Target } from 'lucide-react'
import { useState } from 'react'
import { useMetas } from '../hooks/useMetas'
import MetaModal from '../components/MetaModal'
import ConfirmModal from '../components/ConfirmModal'
import MetaCard from '../components/MetaCard'
import MetaCarousel from '../components/MetaCarousel'
import MetasListModal from '../components/MetasListModal'

export default function MetasAhorro() {
  const { metas, loading, addMeta, updateMeta, deleteMeta } = useMetas()
  const [creando, setCreando] = useState(false)
  const [editando, setEditando] = useState(null)
  const [borrando, setBorrando] = useState(null)
  const [verTodos, setVerTodos] = useState(false)

  const confirmarBorrado = async () => {
    await deleteMeta(borrando.id)
    setBorrando(null)
  }

  return (
    <div className="flex flex-col gap-6">
      {!loading && metas.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-600 dark:text-gray-300">El progreso se calcula con tus ingresos y egresos.</p>
          <button className="min-h-11 rounded-full bg-brand-700 px-5 text-sm font-semibold text-white" onClick={() => setCreando(true)}>Nueva meta</button>
        </div>
      )}

      {/* En mobile solo vive el slider + botón "Ver todos" */}
      {!loading && metas.length > 0 && (
        <div className="sm:hidden">
          <MetaCarousel
            metas={metas}
            onEditar={(m) => setEditando(m)}
            onEliminar={(m) => setBorrando(m)}
          />

          <button
            onClick={() => setVerTodos(true)}
            className="w-full mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-600 dark:text-brand-400 py-2.5 rounded-xl border border-dashed border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900 active:scale-[0.99] transition-all"
          >
            Ver todos ({metas.length})
          </button>
        </div>
      )}

      <div>
        {loading ? (
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Cargando...
          </p>
        ) : metas.length === 0 ? (
          <div className="flex min-h-[48vh] flex-col items-center justify-center gap-4 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200">
              <Target size={30} aria-hidden="true" />
            </span>
            <h2 className="text-xl font-bold tracking-tight">Aún no tienes metas</h2>
            <button
              onClick={() => setCreando(true)}
              className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl active:scale-95 transition-all shadow-sm"
            >
              Crear mi primera meta
            </button>
          </div>
        ) : (
          <div className="hidden sm:grid sm:grid-cols-2 gap-4">
            {metas.map((m) => (
              <MetaCard
                key={m.id}
                meta={m}
                onEditar={() => setEditando(m)}
                onEliminar={() => setBorrando(m)}
              />
            ))}
          </div>
        )}
      </div>

      {verTodos && (
        <MetasListModal
          metas={metas}
          onClose={() => setVerTodos(false)}
          onEditar={(m) => {
            setEditando(m)
            setVerTodos(false)
          }}
          onEliminar={(m) => {
            setBorrando(m)
            setVerTodos(false)
          }}
        />
      )}

      {creando && (
        <MetaModal
          onClose={() => setCreando(false)}
          onSave={addMeta}
        />
      )}

      {editando && (
        <MetaModal
          meta={editando}
          onClose={() => setEditando(null)}
          onSave={(cambios) => updateMeta(editando.id, cambios)}
        />
      )}

      {borrando && (
        <ConfirmModal
          title="Eliminar meta"
          message={`¿Seguro que quieres eliminar la meta "${borrando.nombre}"?`}
          onConfirm={confirmarBorrado}
          onCancel={() => setBorrando(null)}
        />
      )}
    </div>
  )
}
