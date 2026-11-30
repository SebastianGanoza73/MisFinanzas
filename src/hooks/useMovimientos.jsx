import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export function useMovimientos() {
  const { user } = useAuth()
  const [movimientos, setMovimientos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchMovimientos = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const { data, error } = await supabase
      .from('movimientos')
      .select('*, categorias(nombre, icono), cuentas:cuentas!movimientos_cuenta_propietario_fk(id,nombre,entidad,moneda,color,icono)')
      .eq('user_id', user.id)
      .order('fecha', { ascending: false })

    setError(error)
    if (!error) setMovimientos(data || [])
    setLoading(false)
  }, [user])

  useEffect(() => {
    fetchMovimientos()
  }, [fetchMovimientos])

  const addMovimiento = async (movimiento) => {
    const { error } = await supabase
      .from('movimientos')
      .insert([{ ...movimiento, user_id: user.id }])
    if (!error) await fetchMovimientos()
    return { error }
  }

  const updateMovimiento = async (id, cambios) => {
    const { error } = await supabase
      .from('movimientos')
      .update(cambios)
      .eq('id', id)
      .eq('user_id', user.id)
    if (!error) await fetchMovimientos()
    return { error }
  }

  const deleteMovimiento = async (id) => {
    const { error } = await supabase
      .from('movimientos')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
    if (!error) await fetchMovimientos()
    return { error }
  }

  return { movimientos, loading, error, addMovimiento, updateMovimiento, deleteMovimiento, refetch: fetchMovimientos }
}
