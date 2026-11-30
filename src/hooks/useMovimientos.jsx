
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

export function useMovimientos() {
  const { user } = useAuth()
  const uid = user?.id

  const [movimientos, setMovimientos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchMovimientos = useCallback(async () => {
    if (!uid) {
      setMovimientos([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const { data, error } = await supabase
        .from('movimientos')
        .select(`
          *,
          categorias(nombre, icono),
          cuentas:cuentas!movimientos_cuenta_propietario_fk(
            id,
            nombre,
            entidad,
            moneda,
            color,
            icono
          )
        `)
        .eq('user_id', uid)
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw error

      setMovimientos(data || [])

    } catch (error) {
      setError(error)
      console.error('Error al cargar movimientos:', error)
    } finally {
      setLoading(false)
    }
  }, [uid])

  useEffect(() => {
    fetchMovimientos()
  }, [fetchMovimientos])

  const addMovimiento = async movimiento => {
    if (!uid) {
      return {
        error: new Error('Debes iniciar sesión.')
      }
    }

    const { error } = await supabase
      .from('movimientos')
      .insert([{
        ...movimiento,
        user_id: uid
      }])

    if (!error) {
      await fetchMovimientos()
    }

    return { error }
  }

  const updateMovimiento = async (id, cambios) => {
    if (!uid) {
      return {
        error: new Error('Debes iniciar sesión.')
      }
    }

    const { error } = await supabase
      .from('movimientos')
      .update(cambios)
      .eq('id', id)
      .eq('user_id', uid)
      .select('id')
      .single()

    if (!error) {
      await fetchMovimientos()
    }

    return { error }
  }

  const deleteMovimiento = async id => {
    if (!uid) {
      return {
        error: new Error('Debes iniciar sesión.')
      }
    }

    const { error } = await supabase
      .from('movimientos')
      .delete()
      .eq('id', id)
      .eq('user_id', uid)
      .select('id')
      .single()

    if (!error) {
      await fetchMovimientos()
    }

    return { error }
  }

  return {
    movimientos,
    loading,
    error,
    addMovimiento,
    updateMovimiento,
    deleteMovimiento,
    refetch: fetchMovimientos
  }
}
