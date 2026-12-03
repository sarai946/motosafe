'use client'
import React, { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle, XCircle, Clock, RefreshCw, CreditCard } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'

interface SuscripcionAdmin {
  id: string
  plan: string
  precio: number
  fecha_inicio: string
  fecha_fin: string
  estado: 'PENDIENTE' | 'ACTIVO' | 'VENCIDO'
  notas: string | null
  created_at: string
  usuarios: {
    nombre_completo: string
    email: string
  } | null
}

const LABEL_PLAN: Record<string, string> = {
  PRUEBA: 'Mes gratis',
  DIARIO: 'Diario',
  SEMANAL: 'Semanal',
  MENSUAL: 'Mensual',
}

function formatPrecio(v: number) { return v.toLocaleString('es-CO') }
function formatFecha(f: string) {
  return new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function AdminSuscripcionesPage() {
  const { esAdmin, cargando: authCargando } = useAuth()
  const router = useRouter()
  const [suscripciones, setSuscripciones] = useState<SuscripcionAdmin[]>([])
  const [cargando, setCargando] = useState(true)
  const [filtro, setFiltro] = useState<'PENDIENTE' | 'ACTIVO' | 'TODOS'>('PENDIENTE')
  const [aprobando, setAprobando] = useState<string | null>(null)
  const [rechazando, setRechazando] = useState<string | null>(null)

  useEffect(() => {
    if (!authCargando && !esAdmin) router.push('/dashboard')
  }, [esAdmin, authCargando, router])

  const cargar = useCallback(async () => {
    setCargando(true)
    let query = supabase
      .from('suscripciones')
      .select(`
        id, plan, precio, fecha_inicio, fecha_fin, estado, notas, created_at,
        usuarios ( nombre_completo, email )
      `)
      .order('created_at', { ascending: false })

    if (filtro !== 'TODOS') query = query.eq('estado', filtro)

    const { data, error } = await query
    if (error) toast.error('Error cargando suscripciones')
    setSuscripciones((data as unknown as SuscripcionAdmin[]) || [])
    setCargando(false)
  }, [filtro])

  useEffect(() => { cargar() }, [cargar])

  const aprobar = async (id: string) => {
    setAprobando(id)
    try {
      // Recalcular fecha_fin desde ahora (por si pasaron días desde que pagó)
      const sub = suscripciones.find(s => s.id === id)
      if (!sub) return
      const diasPorPlan: Record<string, number> = { DIARIO: 1, SEMANAL: 7, MENSUAL: 30, PRUEBA: 30 }
      const dias = diasPorPlan[sub.plan] ?? 30
      const ahora = new Date()
      const fin = new Date(ahora)
      fin.setDate(fin.getDate() + dias)

      const { error } = await supabase
        .from('suscripciones')
        .update({
          estado: 'ACTIVO',
          fecha_inicio: ahora.toISOString(),
          fecha_fin: fin.toISOString(),
          notas: (sub.notas || '') + ' | ✅ Aprobado por admin',
        })
        .eq('id', id)

      if (error) throw error
      toast.success('✅ Suscripción aprobada y activada')
      cargar()
    } catch {
      toast.error('Error al aprobar')
    } finally {
      setAprobando(null)
    }
  }

  const rechazar = async (id: string) => {
    setRechazando(id)
    try {
      const { error } = await supabase
        .from('suscripciones')
        .update({ estado: 'VENCIDO', notas: 'Rechazado por admin — pago no verificado' })
        .eq('id', id)

      if (error) throw error
      toast.success('Suscripción rechazada')
      cargar()
    } catch {
      toast.error('Error al rechazar')
    } finally {
      setRechazando(null)
    }
  }

  if (authCargando || !esAdmin) return null

  const pendientes = suscripciones.filter(s => s.estado === 'PENDIENTE').length

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-4xl space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#00C562]/20 rounded-xl flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-[#00e070]" />
            </div>
            <div>
              <h1 className="text-white font-display font-bold text-2xl">Suscripciones</h1>
              <p className="text-white/40 text-sm">Gestión de pagos y planes</p>
            </div>
          </div>
          <button onClick={cargar} className="p-2 text-white/40 hover:text-white transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        {/* Badge pendientes */}
        {pendientes > 0 && (
          <div className="flex items-center gap-3 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
            <Clock className="w-5 h-5 text-yellow-400 flex-shrink-0" />
            <div>
              <p className="text-yellow-300 font-semibold text-sm">
                {pendientes} pago{pendientes !== 1 ? 's' : ''} esperando verificación
              </p>
              <p className="text-white/40 text-xs">
                Revisa en tu Nequi y aprueba o rechaza cada uno.
              </p>
            </div>
          </div>
        )}

        {/* Filtros */}
        <div className="flex gap-2">
          {(['PENDIENTE', 'ACTIVO', 'TODOS'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                filtro === f
                  ? 'bg-primary-500 text-white'
                  : 'bg-white/5 text-white/50 hover:text-white'
              }`}
            >
              {f === 'PENDIENTE' ? '⏳ Pendientes' : f === 'ACTIVO' ? '✅ Activos' : '📋 Todos'}
              {f === 'PENDIENTE' && pendientes > 0 && (
                <span className="ml-2 bg-yellow-500 text-black text-xs font-bold px-1.5 py-0.5 rounded-full">
                  {pendientes}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Lista */}
        {cargando ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="skeleton h-24 rounded-2xl" />)}
          </div>
        ) : suscripciones.length === 0 ? (
          <div className="text-center py-12 text-white/30">
            <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No hay suscripciones {filtro !== 'TODOS' ? filtro.toLowerCase() + 's' : ''}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {suscripciones.map(sub => (
              <div
                key={sub.id}
                className={`card border transition-colors ${
                  sub.estado === 'PENDIENTE'
                    ? 'border-yellow-500/30 bg-yellow-500/5'
                    : sub.estado === 'ACTIVO'
                    ? 'border-[#00C562]/20'
                    : 'border-white/10 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    {/* Usuario */}
                    <p className="text-white font-semibold text-sm truncate">
                      {sub.usuarios?.nombre_completo || 'Usuario desconocido'}
                    </p>
                    <p className="text-white/40 text-xs truncate">{sub.usuarios?.email}</p>

                    {/* Info plan */}
                    <div className="flex flex-wrap gap-2 mt-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        sub.plan === 'DIARIO' ? 'bg-yellow-500/20 text-yellow-300' :
                        sub.plan === 'SEMANAL' ? 'bg-blue-500/20 text-blue-300' :
                        'bg-purple-500/20 text-purple-300'
                      }`}>
                        {LABEL_PLAN[sub.plan] ?? sub.plan}
                      </span>
                      <span className="text-xs text-[#00e070] font-bold">
                        ${formatPrecio(sub.precio)} COP
                      </span>
                      <span className="text-xs text-white/30">
                        Solicitado: {formatFecha(sub.created_at)}
                      </span>
                    </div>

                    {sub.estado === 'ACTIVO' && (
                      <p className="text-xs text-[#00e070]/70 mt-1">
                        Activo hasta: {formatFecha(sub.fecha_fin)}
                      </p>
                    )}
                  </div>

                  {/* Acciones */}
                  <div className="flex flex-col gap-2 flex-shrink-0">
                    {sub.estado === 'PENDIENTE' && (
                      <>
                        <button
                          onClick={() => aprobar(sub.id)}
                          disabled={aprobando === sub.id}
                          className="flex items-center gap-1.5 px-3 py-2 bg-[#00C562]/20 hover:bg-[#00C562]/30 text-[#00e070] text-xs font-bold rounded-xl transition-colors disabled:opacity-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          {aprobando === sub.id ? 'Aprobando…' : 'Aprobar'}
                        </button>
                        <button
                          onClick={() => rechazar(sub.id)}
                          disabled={rechazando === sub.id}
                          className="flex items-center gap-1.5 px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold rounded-xl transition-colors disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {rechazando === sub.id ? 'Rechazando…' : 'Rechazar'}
                        </button>
                      </>
                    )}
                    {sub.estado === 'ACTIVO' && (
                      <span className="flex items-center gap-1 text-[#00e070] text-xs font-medium px-2 py-1">
                        <CheckCircle className="w-3.5 h-3.5" /> Activo
                      </span>
                    )}
                    {sub.estado === 'VENCIDO' && (
                      <span className="text-white/30 text-xs px-2 py-1">Vencido</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
