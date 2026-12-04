'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Users, Bike, AlertTriangle, Map, Shield, Settings,
  Bell, FileText, ChevronRight, CreditCard, Ambulance,
  RefreshCw, TrendingUp
} from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'

interface Stats {
  usuarios: number
  motocicletas: number
  alertasActivas: number
  suscripcionesPendientes: number
  suscripcionesActivas: number
  ambulancias: number
}

export default function AdminPage() {
  const { esAdmin, rol, cargando: authCargando } = useAuth()
  const router = useRouter()
  const [stats, setStats] = useState<Stats>({
    usuarios: 0, motocicletas: 0, alertasActivas: 0,
    suscripcionesPendientes: 0, suscripcionesActivas: 0, ambulancias: 0,
  })
  const [cargandoStats, setCargandoStats] = useState(true)

  useEffect(() => {
    if (!authCargando && !esAdmin) router.push('/dashboard')
  }, [esAdmin, authCargando, router])

  const cargarStats = async () => {
    setCargandoStats(true)
    const [
      { count: usuarios },
      { count: motocicletas },
      { count: alertas },
      { count: pendientes },
      { count: activas },
      { count: ambulancias },
    ] = await Promise.all([
      supabase.from('usuarios').select('*', { count: 'exact', head: true }).eq('role', 'user'),
      supabase.from('motocicletas').select('*', { count: 'exact', head: true }),
      supabase.from('alertas_viales').select('*', { count: 'exact', head: true }).eq('activa', true),
      supabase.from('suscripciones').select('*', { count: 'exact', head: true }).eq('estado', 'PENDIENTE'),
      supabase.from('suscripciones').select('*', { count: 'exact', head: true }).eq('estado', 'ACTIVO'),
      supabase.from('conductores_ambulancia').select('*', { count: 'exact', head: true }),
    ])
    setStats({
      usuarios: usuarios || 0,
      motocicletas: motocicletas || 0,
      alertasActivas: alertas || 0,
      suscripcionesPendientes: pendientes || 0,
      suscripcionesActivas: activas || 0,
      ambulancias: ambulancias || 0,
    })
    setCargandoStats(false)
  }

  useEffect(() => {
    if (esAdmin) cargarStats()
  }, [esAdmin])

  if (authCargando) return (
    <div className="min-h-screen bg-dark-900 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
  if (!esAdmin) return null

  const statCards = [
    { label: 'Motociclistas', value: stats.usuarios, icono: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Motocicletas', value: stats.motocicletas, icono: Bike, color: 'text-green-400', bg: 'bg-green-500/10' },
    { label: 'Alertas activas', value: stats.alertasActivas, icono: AlertTriangle, color: 'text-orange-400', bg: 'bg-orange-500/10' },
    { label: 'Pagos pendientes', value: stats.suscripcionesPendientes, icono: CreditCard, color: 'text-yellow-400', bg: 'bg-yellow-500/10', urgente: stats.suscripcionesPendientes > 0 },
    { label: 'Planes activos', value: stats.suscripcionesActivas, icono: TrendingUp, color: 'text-accent-400', bg: 'bg-accent-500/10' },
    { label: 'Ambulancias', value: stats.ambulancias, icono: Ambulance, color: 'text-red-400', bg: 'bg-red-500/10' },
  ]

  const acciones = [
    { href: '/admin/usuarios', icono: Users, titulo: 'Gestionar usuarios', desc: 'Ver, activar, bloquear y cambiar roles', badge: null },
    { href: '/admin/suscripciones', icono: CreditCard, titulo: 'Suscripciones y pagos', desc: 'Aprobar pagos Nequi y gestionar planes', badge: stats.suscripcionesPendientes > 0 ? stats.suscripcionesPendientes : null },
    { href: '/admin/ambulancias', icono: Ambulance, titulo: 'Centrales de ambulancia', desc: 'Agregar, bloquear y eliminar centrales', badge: null },
    { href: '/admin/sos', icono: Shield, titulo: 'Burbuja SOS', desc: 'Editar botones, colores y textos del menú SOS', badge: null },
    { href: '/admin/alertas', icono: AlertTriangle, titulo: 'Alertas viales', desc: 'Moderar y verificar alertas reportadas', badge: null },
    { href: '/admin/establecimientos', icono: Map, titulo: 'Establecimientos', desc: 'Aprobar y administrar el mapa motero', badge: null },
    { href: '/admin/reportes', icono: FileText, titulo: 'Reportes de emergencia', desc: 'Consultar reportes activos e historial', badge: null },
  ]

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-4xl space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500 rounded-xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-white font-display font-bold text-2xl">Panel de control</h1>
              <p className="text-white/40 text-sm capitalize">{rol} · MotoSafe</p>
            </div>
          </div>
          <button onClick={cargarStats} className="p-2 text-white/40 hover:text-white transition-colors">
            <RefreshCw className={`w-4 h-4 ${cargandoStats ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Stats */}
        <div>
          <h2 className="text-white/60 text-xs font-semibold uppercase tracking-wide mb-3">Estadísticas en tiempo real</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {statCards.map(card => (
              <div key={card.label} className={`card border ${card.urgente ? 'border-yellow-500/40 bg-yellow-500/5' : 'border-white/10'}`}>
                <div className={`w-9 h-9 ${card.bg} rounded-xl flex items-center justify-center mb-3`}>
                  <card.icono className={`w-4 h-4 ${card.color}`} />
                </div>
                <p className={`font-display font-bold text-2xl ${card.urgente ? 'text-yellow-300' : 'text-white'}`}>
                  {cargandoStats ? '—' : card.value}
                </p>
                <p className="text-white/40 text-xs mt-0.5">{card.label}</p>
                {card.urgente && <p className="text-yellow-400 text-[10px] mt-1">⚠️ Requiere atención</p>}
              </div>
            ))}
          </div>
        </div>

        {/* Acciones */}
        <div>
          <h2 className="text-white/60 text-xs font-semibold uppercase tracking-wide mb-3">Gestión</h2>
          <div className="space-y-2">
            {acciones.map(accion => (
              <Link key={accion.href} href={accion.href}
                className="card border border-white/10 hover:border-primary-500/40 transition-colors flex items-center gap-4 p-4 group">
                <div className="w-10 h-10 bg-primary-500/10 rounded-xl flex items-center justify-center shrink-0">
                  <accion.icono className="w-5 h-5 text-primary-400" />
                </div>
                <div className="flex-1">
                  <p className="text-white font-medium text-sm">{accion.titulo}</p>
                  <p className="text-white/40 text-xs">{accion.desc}</p>
                </div>
                {accion.badge && (
                  <span className="bg-yellow-500 text-black text-xs font-bold px-2 py-0.5 rounded-full">
                    {accion.badge}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-white/60" />
              </Link>
            ))}
          </div>
        </div>

      </div>
    </DashboardLayout>
  )
}
