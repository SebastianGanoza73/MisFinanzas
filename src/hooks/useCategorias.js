import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export function useCategorias() {
  const { user } = useAuth()
  const uid = user?.id
  const [categorias, setCategorias] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const fetchCategorias = useCallback(async () => {
    if (!uid) { setCategorias([]); setLoading(false); return }
    setLoading(true)
    const seed = await supabase.rpc('inicializar_categorias_v3')
    if (seed.error) {setError(seed.error);setLoading(false);return}
    const { data, error } = await supabase.from('categorias').select('*').eq('user_id', uid).order('created_at')
    setError(error)
    if (!error) setCategorias(data || [])
    setLoading(false)
  }, [uid])
  useEffect(() => { fetchCategorias() }, [fetchCategorias])
  async function guardar(id, datos) {
    if (!uid) return { error: new Error('Inicia sesión.') }
    const resultado = id
      ? await supabase.from('categorias').update(datos).eq('id', id).eq('user_id', uid).select('id').single()
      : await supabase.from('categorias').insert({...datos, user_id: uid, es_predefinida: false})
    if (!resultado.error) {
      if (id) setCategorias(prev => prev.map(c => c.id === id ? {...c,...datos} : c))
      else await fetchCategorias()
    }
    return { error: resultado.error }
  }
  const addCategoria = datos => guardar(null, datos)
  const updateCategoria = (id, datos) => guardar(id, datos)
  const deleteCategoria = id => guardar(id, {activa: false})
  async function eliminarCategoria(id, destino) {
    const {error}=await supabase.rpc('eliminar_categoria_v3',{p_id:id,p_destino:destino||null})
    if(!error) setCategorias(prev=>prev.filter(c=>c.id!==id))
    return {error}
  }
  return { categorias, loading, error, addCategoria, updateCategoria, deleteCategoria, eliminarCategoria, refetch: fetchCategorias }
}
