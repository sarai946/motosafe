import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'

export type EstadoAcceso = 'cargando' | 'activo' | 'bloqueado'

interface Suscripcion {
  plan: string
  estado: string
  fecha_fin: string
}

interface UseSuscripcionResult {
  estadoAcceso: EstadoAcceso
  suscripcion: Suscripcion | null
  tieneAcceso: boolean   // true = puede usar la app
  recargar: () => void
}

export function useSuscripcion(): UseSuscripcionResult {
  const { user } = useAuth()
  const [estadoAcceso, setEstadoAcceso] = useState<EstadoAcceso>('cargando')
  const [suscripcion, setSuscripcion] = useState<Suscripcion | null>(null)

  const verificar = useCallback(async () => {
    if (!user) { setEstadoAcceso('bloqueado'); return }

    // Busca cualquier suscripción activa (incluye PRUEBA del mes gratis)
    const { data } = await supabase
      .from('suscripciones')
      .select('plan, estado, fecha_fin')
      .eq('estado', 'ACTIVO')
      .gt('fecha_fin', new Date().toISOString())
      .order('fecha_fin', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (data) {
      setSuscripcion(data as Suscripcion)
      setEstadoAcceso('activo')
    } else {
      setSuscripcion(null)
      setEstadoAcceso('bloqueado')
    }
  }, [user])

  useEffect(() => { verificar() }, [verificar])

  return {
    estadoAcceso,
    suscripcion,
    tieneAcceso: estadoAcceso === 'activo',
    recargar: verificar,
  }
}
