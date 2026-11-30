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
    if (!resultado.error) await fetchCategorias()
    return { error: resultado.error }
  }
  const addCategoria = datos => guardar(null, datos)
  const updateCategoria = (id, datos) => guardar(id, datos)
  const deleteCategoria = id => guardar(id, {activa: false})
  return { categorias, loading, error, addCategoria, updateCategoria, deleteCategoria, refetch: fetchCategorias }
}
