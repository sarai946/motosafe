'use client'
import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { Shield, MapPin, User, CheckCircle, Phone, Clock } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'

interface Props { solicitudId: string }

interface Solicitud {
  id: string
  accidentado_nombres: string
  accidentado_apellidos: string
  accidentado_placa: string
  accidentado_sangre: string
  accidentado_eps: string
  accidentado_alergias: string
  lat: number
  lng: number
  direccion: string
  maps_url: string
  foto_url: string
  estado: string
  created_at: string
  conductor_id: string | null
  conductores_ambulancia?: {
    nombres: string
    apellidos: string
    empresa: string
    placa_ambulancia: string
    tipo_ambulancia: string
    celular: string
  } | null
}

export default function SolicitudAmbulanciaView({ solicitudId }: Props) {
  const [solicitud, setSolicitud] = useState<Solicitud | null>(null)
  const [cargando, setCargando] = useState(true)
  const [segundos, setSegundos] = useState(0)

  // Cargar solicitud
  useEffect(() => {
    const cargar = async () => {
      const { data, error } = await supabase
        .from('solicitudes_ambulancia')
        .select('*, conductores_ambulancia(nombres, apellidos, empresa, placa_ambulancia, tipo_ambulancia, celular)')
        .eq('id', solicitudId)
        .single()

      if (error || !data) {
        toast.error('No se encontró la solicitud')
        setCargando(false)
        return
      }
      setSolicitud(data as Solicitud)
      setCargando(false)
    }
    cargar()
  }, [solicitudId])

  // Suscripción realtime — detecta cuando un conductor acepta
  useEffect(() => {
    const channel = supabase
      .channel(`solicitud-${solicitudId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'solicitudes_ambulancia',
        filter: `id=eq.${solicitudId}`,
      }, async (payload) => {
        // Recargar con datos del conductor
        const { data } = await supabase
          .from('solicitudes_ambulancia')
          .select('*, conductores_ambulancia(nombres, apellidos, empresa, placa_ambulancia, tipo_ambulancia, celular)')
          .eq('id', solicitudId)
          .single()
        if (data) setSolicitud(data as Solicitud)
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [solicitudId])

  // Contador mientras busca
  useEffect(() => {
    if (solicitud?.estado !== 'PENDIENTE') return
    const interval = setInterval(() => setSegundos(s => s + 1), 1000)
    return () => clearInterval(interval)
  }, [solicitud?.estado])

  if (cargando) return (
    <div className="min-h-screen bg-dark-900 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!solicitud) return (
    <div className="min-h-screen bg-dark-900 flex items-center justify-center p-4 text-center">
      <div>
        <p className="text-white text-lg font-bold mb-2">Solicitud no encontrada</p>
        <Link href="/" className="text-primary-400 underline text-sm">Volver al inicio</Link>
      </div>
    </div>
  )

  const conductor = solicitud.conductores_ambulancia
  const aceptada = solicitud.estado === 'ACEPTADA' || solicitud.estado === 'EN_CAMINO'

  return (
    <div className="min-h-screen bg-dark-900">
      {/* Header */}
      <div className={`py-4 px-4 transition-all ${aceptada ? 'bg-gradient-to-r from-green-700 to-green-500' : 'bg-gradient-to-r from-red-700 to-red-500'}`}>
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-white" />
            <span className="text-white font-bold text-sm">MotoSafe — Ambulancias</span>
          </div>
          <span className="text-white/60 text-xs">#{solicitudId.slice(-6)}</span>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-5 space-y-4">

        {/* ── BUSCANDO conductor ── */}
        {solicitud.estado === 'PENDIENTE' && (
          <div className="card border border-red-500/30 bg-red-500/5 text-center py-8 space-y-4">
            <div className="w-16 h-16 border-4 border-red-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <div>
              <h2 className="text-white font-bold text-xl">Buscando ambulancia...</h2>
              <p className="text-white/50 text-sm mt-1">
                Notificando unidades cercanas · {Math.floor(segundos / 60)}:{String(segundos % 60).padStart(2, '0')}
              </p>
            </div>
            <div className="flex justify-center gap-1">
              {[1,2,3].map(i => (
                <div key={i} className="w-2 h-2 bg-red-400 rounded-full animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
            <p className="text-white/30 text-xs">Tu solicitud fue enviada a todas las ambulancias disponibles en la zona</p>
          </div>
        )}

        {/* ── ACEPTADA ── */}
        {aceptada && conductor && (
          <>
            <div className="card border border-green-500/30 bg-green-500/5 text-center py-5 space-y-2">
              <div className="w-14 h-14 bg-green-500/20 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle className="w-7 h-7 text-green-400" />
              </div>
              <h2 className="text-white font-bold text-xl">¡Ambulancia en camino!</h2>
              <p className="text-green-300 text-sm">Un conductor aceptó tu solicitud</p>
            </div>

            {/* Datos conductor */}
            <div className="card border border-white/10 space-y-3">
              <p className="text-white/40 text-xs uppercase font-semibold">Conductor asignado</p>
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 bg-red-500/20 rounded-2xl flex items-center justify-center text-2xl">🚑</div>
                <div>
                  <p className="text-white font-bold">{conductor.nombres} {conductor.apellidos}</p>
                  <p className="text-white/60 text-sm">{conductor.empresa}</p>
                  <p className="text-white/40 text-xs">{conductor.tipo_ambulancia} · {conductor.placa_ambulancia}</p>
                </div>
              </div>
              <a href={`tel:${conductor.celular}`}
                className="w-full flex items-center justify-center gap-2 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl transition-colors">
                <Phone className="w-4 h-4" /> Llamar al conductor
              </a>
            </div>
          </>
        )}

        {/* Datos del accidentado */}
        <div className="card border border-red-500/20 bg-red-500/5 space-y-2">
          <p className="text-red-300 text-xs uppercase font-semibold">Información del accidentado</p>
          <p className="text-white font-semibold">{solicitud.accidentado_nombres} {solicitud.accidentado_apellidos}</p>
          {solicitud.accidentado_placa && <p className="text-white/60 text-xs">🏍️ Placa: <strong className="text-accent-300">{solicitud.accidentado_placa}</strong></p>}
          {solicitud.accidentado_sangre && <p className="text-red-300 text-xs font-semibold">🩸 {solicitud.accidentado_sangre}</p>}
          {solicitud.accidentado_eps && <p className="text-white/50 text-xs">🏥 {solicitud.accidentado_eps}</p>}
          {solicitud.accidentado_alergias && <p className="text-yellow-300 text-xs">⚠️ {solicitud.accidentado_alergias}</p>}
        </div>

        {/* Mapa / ubicación */}
        {solicitud.lat && solicitud.lng && (
          <div className="card border border-white/10 space-y-3">
            <p className="text-white/40 text-xs uppercase font-semibold">Ubicación del accidente</p>
            {/* Iframe de Google Maps */}
            <div className="rounded-xl overflow-hidden" style={{ height: 220 }}>
              <iframe
                width="100%" height="220"
                src={`https://maps.google.com/maps?q=${solicitud.lat},${solicitud.lng}&z=16&output=embed`}
                className="border-0"
                loading="lazy"
                title="Ubicación del accidente"
              />
            </div>
            <a href={`https://www.google.com/maps?q=${solicitud.lat},${solicitud.lng}`}
              target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 text-primary-400 text-sm hover:text-primary-300">
              <MapPin className="w-4 h-4" /> Abrir en Google Maps →
            </a>
            <p className="text-white/20 text-xs font-mono">{solicitud.lat.toFixed(6)}, {solicitud.lng.toFixed(6)}</p>
          </div>
        )}

        {/* Foto del accidente */}
        {solicitud.foto_url && (
          <div className="card border border-white/10 space-y-2">
            <p className="text-white/40 text-xs uppercase font-semibold">Foto del accidente</p>
            <a href={solicitud.foto_url} target="_blank" rel="noopener noreferrer">
              <img src={solicitud.foto_url} alt="Foto accidente" className="w-full rounded-xl object-cover max-h-64" />
            </a>
          </div>
        )}

        <div className="text-center pb-4">
          <Link href="/" className="text-white/30 text-xs underline">Volver al inicio</Link>
        </div>
      </div>
    </div>
  )
}
