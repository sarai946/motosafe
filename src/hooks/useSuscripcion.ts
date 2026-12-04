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
  const { user, esAdmin } = useAuth()
  const [estadoAcceso, setEstadoAcceso] = useState<EstadoAcceso>('cargando')
  const [suscripcion, setSuscripcion] = useState<Suscripcion | null>(null)

  const verificar = useCallback(async () => {
    if (!user) { setEstadoAcceso('bloqueado'); return }

    // Admins siempre tienen acceso
    if (esAdmin) { setEstadoAcceso('activo'); return }

    // 1. Verificar si tiene suscripción activa en tabla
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
      return
    }

    // 2. Verificar mes gratis: usuario registrado hace menos de 30 días
    const { data: usuario } = await supabase
      .from('usuarios')
      .select('created_at')
      .eq('auth_id', user.uid)
      .single()

    if (usuario) {
      const diasDesdeRegistro = Math.floor(
        (Date.now() - new Date(usuario.created_at).getTime()) / (1000 * 60 * 60 * 24)
      )
      if (diasDesdeRegistro < 30) {
        // Primer mes gratis
        setSuscripcion({ plan: 'PRUEBA', estado: 'ACTIVO', fecha_fin: new Date(new Date(usuario.created_at).getTime() + 30 * 24 * 60 * 60 * 1000).toISOString() })
        setEstadoAcceso('activo')
        return
      }
    }

    setSuscripcion(null)
    setEstadoAcceso('bloqueado')
  }, [user, esAdmin])

  useEffect(() => { verificar() }, [verificar])

  return {
    estadoAcceso,
    suscripcion,
    tieneAcceso: estadoAcceso === 'activo',
    recargar: verificar,
  }
}
