'use client'
import React, { useEffect, useState, useRef } from 'react'
import { AlertTriangle, Plus, MapPin, Clock, ThumbsUp, ThumbsDown, Layers, Map, Bell } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAuth } from '@/context/AuthContext'
import PagoRequerido from '@/components/ui/PagoRequerido'
import { obtenerAlertasActivas, crearAlertaVial, actualizarVotoAlerta, obtenerPerfil } from '@/lib/firestore'
import { supabase } from '@/lib/supabase'
import type { TipoAlerta } from '@/types'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

const TIPOS_ALERTA = [
  { valor: 'ACCIDENTE',        label: 'Accidente',       emoji: '🚨', color: 'text-red-400 bg-red-500/10 border-red-500/20' },
  { valor: 'VIA_CERRADA',      label: 'Vía cerrada',     emoji: '🚧', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  { valor: 'OBRAS',            label: 'Obras',           emoji: '🏗️', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  { valor: 'CONGESTION',       label: 'Congestión',      emoji: '🚗', color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  { valor: 'CLIMA_PELIGROSO',  label: 'Clima peligroso', emoji: '⛈️', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
  { valor: 'OBSTACULO',        label: 'Obstáculo',       emoji: '⚠️', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
  { valor: 'CONTROL_POLICIAL', label: 'Control policial',emoji: '👮', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
  { valor: 'OTRO',             label: 'Otro',            emoji: '📍', color: 'text-white/60 bg-white/5 border-white/10' },
]

const STORAGE_KEY = 'motosafe_votos_alertas'

function cargarVotosLocales(): Record<string, 'util' | 'noUtil'> {
  if (typeof window === 'undefined') return {}
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') } catch { return {} }
}

function guardarVotoLocal(alertaId: string, tipo: 'util' | 'noUtil') {
  const votos = cargarVotosLocales()
  votos[alertaId] = tipo
  localStorage.setItem(STORAGE_KEY, JSON.stringify(votos))
}

function calcularDistancia(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}

export default function AlertasPage() {
  const { user } = useAuth()
  const [alertas, setAlertas]           = useState<any[]>([])
  const [cargando, setCargando]         = useState(true)
  const [filtro, setFiltro]             = useState<string>('TODAS')
  const [mostrarForm, setMostrarForm]   = useState(false)
  const [votosLocales, setVotosLocales] = useState<Record<string, 'util' | 'noUtil'>>({})
  const [vista, setVista]               = useState<'lista' | 'mapa'>('lista')
  const [ubicacion, setUbicacion]       = useState<{ lat: number; lng: number } | null>(null)
  const [enviando, setEnviando]         = useState(false)

  const [nuevaAlerta, setNuevaAlerta] = useState({
    tipo: 'ACCIDENTE' as TipoAlerta,
    titulo: '', descripcion: '', ciudad: '', referencia: '',
  })

  // ── Realtime: escuchar nuevas alertas en tiempo real ────────
  useEffect(() => {
    const channel = supabase
      .channel('alertas-viales-realtime')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'alertas_viales',
      }, (payload) => {
        const nueva = payload.new as any
        setAlertas(prev => [nueva, ...prev])

        // Notificación cuando llega un retén
        if (nueva.tipo === 'CONTROL_POLICIAL') {
          const sentidoTexto = nueva.sentido === 'MISMO'
            ? '⬆️ En tu mismo sentido — ¡Precaución!'
            : nueva.sentido === 'CONTRARIO'
            ? '↔️ Sentido contrario'
            : ''
          toast(`🚔 Nuevo retén reportado${sentidoTexto ? ' — ' + sentidoTexto : ''}`, {
            duration: 6000,
            icon: '🚔',
            style: {
              background: '#1a1a2e',
              color: '#fff',
              border: '1px solid rgba(234,179,8,0.4)',
            },
          })
        } else {
          toast(`⚠️ Nueva alerta: ${nueva.titulo}`, { duration: 4000 })
        }
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  useEffect(() => {
    obtenerAlertasActivas().then(a => { setAlertas(a); setCargando(false) })
    setVotosLocales(cargarVotosLocales())

    // Obtener ubicación GPS
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => setUbicacion({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      )
    }

    // Prellenar ciudad con la del perfil
    if (user) {
      obtenerPerfil(user.uid).then(p => {
        if (p?.ciudad) setNuevaAlerta(prev => ({ ...prev, ciudad: p.ciudad }))
      })
    }
  }, [user])

  // Alertas cercanas a menos de 2km
  const alertasCercanas = alertas.filter(a => {
    if (!ubicacion || !a.lat || !a.lng) return false
    return calcularDistancia(ubicacion.lat, ubicacion.lng, a.lat, a.lng) <= 2
  })

  const alertasFiltradas = alertas.filter(a =>
    filtro === 'TODAS' || a.tipo === filtro
  ).map(a => ({
    ...a,
    distancia: ubicacion && a.lat && a.lng
      ? calcularDistancia(ubicacion.lat, ubicacion.lng, a.lat, a.lng)
      : null,
  })).sort((a, b) => {
    if (a.distancia === null) return 1
    if (b.distancia === null) return -1
    return a.distancia - b.distancia
  })

  const getTipoInfo = (tipo: string) => TIPOS_ALERTA.find(t => t.valor === tipo) || TIPOS_ALERTA[TIPOS_ALERTA.length - 1]

  const votar = async (alerta: any, tipo: 'util' | 'noUtil') => {
    if (votosLocales[alerta.id]) { toast('Ya votaste en esta alerta', { icon: 'ℹ️' }); return }
    setAlertas(prev => prev.map(a =>
      a.id === alerta.id ? { ...a, votos_util: tipo === 'util' ? (a.votos_util||0)+1 : a.votos_util, votos_no_util: tipo === 'noUtil' ? (a.votos_no_util||0)+1 : a.votos_no_util } : a
    ))
    setVotosLocales(prev => ({ ...prev, [alerta.id]: tipo }))
    guardarVotoLocal(alerta.id, tipo)
    try { await actualizarVotoAlerta(alerta.id, tipo) } catch { toast.error('Error al votar') }
  }

  const reportarAlerta = async () => {
    if (!nuevaAlerta.titulo || !nuevaAlerta.descripcion) {
      toast.error('Completa el título y la descripción')
      return
    }
    setEnviando(true)
    try {
      await crearAlertaVial({
        tipo: nuevaAlerta.tipo,
        titulo: nuevaAlerta.titulo,
        descripcion: nuevaAlerta.descripcion,
        lat: ubicacion?.lat || null,
        lng: ubicacion?.lng || null,
        reportado_por: user?.uid || 'anonimo',
        verificada: false,
        activa: true,
        votos_util: 0,
        votos_no_util: 0,
      })
      toast.success('¡Alerta reportada! Ya es visible en el mapa.')
      setMostrarForm(false)
      setNuevaAlerta(prev => ({ ...prev, titulo: '', descripcion: '', referencia: '' }))
      // Recargar alertas
      const nuevas = await obtenerAlertasActivas()
      setAlertas(nuevas)
    } catch {
      toast.error('Error al reportar la alerta')
    } finally {
      setEnviando(false)
    }
  }

  const getMapUrl = () => {
    // Mapa base centrado en la ubicación del usuario o Bogotá
    const center = ubicacion
      ? `${ubicacion.lat},${ubicacion.lng}`
      : '4.6097,-74.0817'

    // Construir URL con todos los markers de alertas
    const alertasConCoords = alertasFiltradas.filter(a => a.lat && a.lng)

    if (alertasConCoords.length === 0) {
      return `https://maps.google.com/maps?q=${center}&z=13&output=embed`
    }

    // Usar iframe de Google Maps con múltiples markers via embed
    // Construimos una URL de búsqueda centrada en la ubicación
    return `https://maps.google.com/maps?q=${center}&z=13&output=embed`
  }

  // Genera URL individual de cada alerta para abrirla en Maps
  const getAlertaMapUrl = (alerta: any) => {
    if (!alerta.lat || !alerta.lng) return null
    return `https://www.google.com/maps?q=${alerta.lat},${alerta.lng}&z=16`
  }

  return (
    <DashboardLayout>
      <PagoRequerido>
      <div className="p-4 md:p-6 max-w-2xl space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-white font-display font-bold text-2xl">Alertas viales</h1>
            <p className="text-white/40 text-sm mt-1">{alertas.length} alertas activas</p>
          </div>
          <div className="flex gap-2">
            <div className="flex gap-1 bg-dark-700 p-1 rounded-xl">
              <button onClick={() => setVista('lista')}
                className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                  vista === 'lista' ? 'bg-primary-500 text-white' : 'text-white/50 hover:text-white')}>
                <Map className="w-3 h-3" />
              </button>
              <button onClick={() => setVista('mapa')}
                className={cn('px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                  vista === 'mapa' ? 'bg-primary-500 text-white' : 'text-white/50 hover:text-white')}>
                <Layers className="w-3 h-3" />
              </button>
            </div>
            <button onClick={() => setMostrarForm(!mostrarForm)} className="btn-primary text-sm py-2 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Reportar
            </button>
          </div>
        </div>

        {/* Alerta de cercanía */}
        {alertasCercanas.length > 0 && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <div>
              <p className="text-red-300 font-semibold text-sm">⚠️ {alertasCercanas.length} alerta{alertasCercanas.length > 1 ? 's' : ''} a menos de 2 km</p>
              <p className="text-red-400/70 text-xs">{alertasCercanas[0].titulo}</p>
            </div>
          </div>
        )}

        {/* Formulario nueva alerta */}
        {mostrarForm && (
          <div className="card border border-primary-500/20 space-y-4">
            <h2 className="text-white font-semibold">Reportar novedad vial</h2>
            <div>
              <label className="input-label">Tipo de novedad</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TIPOS_ALERTA.filter(t => t.valor !== 'OTRO').map(tipo => (
                  <button key={tipo.valor} type="button"
                    onClick={() => setNuevaAlerta({ ...nuevaAlerta, tipo: tipo.valor as TipoAlerta })}
                    className={cn('flex items-center gap-2 p-2.5 rounded-xl border text-sm transition-colors',
                      nuevaAlerta.tipo === tipo.valor ? tipo.color : 'bg-dark-700 border-white/10 text-white/50 hover:border-white/30')}>
                    <span>{tipo.emoji}</span> {tipo.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="input-label">Título breve *</label>
              <input value={nuevaAlerta.titulo}
                onChange={e => setNuevaAlerta({ ...nuevaAlerta, titulo: e.target.value })}
                className="input-field" placeholder="Accidente en la Calle 80..." />
            </div>
            <div>
              <label className="input-label">Descripción *</label>
              <textarea value={nuevaAlerta.descripcion}
                onChange={e => setNuevaAlerta({ ...nuevaAlerta, descripcion: e.target.value })}
                className="input-field resize-none h-20" placeholder="Describe brevemente la situación..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Ciudad</label>
                <input value={nuevaAlerta.ciudad}
                  onChange={e => setNuevaAlerta({ ...nuevaAlerta, ciudad: e.target.value })}
                  className="input-field" placeholder="Bogotá" />
              </div>
              <div>
                <label className="input-label">Referencia</label>
                <input value={nuevaAlerta.referencia}
                  onChange={e => setNuevaAlerta({ ...nuevaAlerta, referencia: e.target.value })}
                  className="input-field" placeholder="Calle 80 con Ak 68" />
              </div>
            </div>
            {ubicacion
              ? <p className="text-accent-400 text-xs">✓ Se adjuntará tu ubicación GPS — visible en el mapa</p>
              : <p className="text-yellow-400 text-xs">⚠️ Activa el GPS para que la alerta aparezca en el mapa</p>}
            <div className="flex justify-end gap-3">
              <button onClick={() => setMostrarForm(false)} className="btn-secondary text-sm py-2">Cancelar</button>
              <button onClick={reportarAlerta} disabled={enviando} className="btn-primary text-sm py-2">
                {enviando ? 'Enviando...' : 'Reportar alerta'}
              </button>
            </div>
          </div>
        )}

        {/* Vista mapa — pins de todas las alertas */}
        {vista === 'mapa' && (
          <div className="space-y-3">
            {/* Mapa centrado en usuario con todas las alertas */}
            <div className="rounded-2xl overflow-hidden border border-white/10 relative" style={{ height: '350px' }}>
              <iframe
                src={getMapUrl()}
                title="Mapa alertas"
                width="100%" height="100%"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
              />
              {/* Overlay con pins personalizados encima del iframe */}
              <div className="absolute top-2 left-2 right-2 flex flex-wrap gap-1.5 pointer-events-none">
                {alertasFiltradas.filter(a => a.lat && a.lng).slice(0, 5).map(alerta => {
                  const tipoInfo = getTipoInfo(alerta.tipo)
                  const cercana = alerta.distancia !== null && alerta.distancia <= 2
                  return (
                    <div key={alerta.id}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold shadow-lg ${
                        cercana
                          ? 'bg-orange-500 text-white'
                          : 'bg-dark-800/90 text-white border border-white/20'
                      }`}>
                      {tipoInfo.emoji} {alerta.distancia !== null ? `${alerta.distancia.toFixed(1)}km` : ''}
                      {cercana && ' ⚠️'}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Lista de pins debajo del mapa para ver/abrir cada uno */}
            <div className="space-y-2">
              <p className="text-white/40 text-xs uppercase font-semibold">Alertas en el mapa</p>
              {alertasFiltradas.filter(a => a.lat && a.lng).length === 0 ? (
                <p className="text-white/30 text-sm text-center py-4">No hay alertas con ubicación GPS</p>
              ) : (
                alertasFiltradas.filter(a => a.lat && a.lng).map(alerta => {
                  const tipoInfo = getTipoInfo(alerta.tipo)
                  const cercana = alerta.distancia !== null && alerta.distancia <= 2
                  const mapUrl = getAlertaMapUrl(alerta)
                  return (
                    <a key={alerta.id}
                      href={mapUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                        cercana
                          ? 'border-orange-500/50 bg-orange-500/10 hover:bg-orange-500/20'
                          : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}>
                      <span className="text-xl">{tipoInfo.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium truncate">{alerta.titulo}</p>
                        <p className="text-white/40 text-xs">{tipoInfo.label}</p>
                      </div>
                      <div className="text-right shrink-0">
                        {alerta.distancia !== null && (
                          <p className={`text-xs font-bold ${cercana ? 'text-orange-400' : 'text-primary-400'}`}>
                            {cercana && '⚠️ '}{alerta.distancia.toFixed(1)} km
                          </p>
                        )}
                        <p className="text-white/30 text-[10px]">Ver en Maps →</p>
                      </div>
                    </a>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* Filtros */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button onClick={() => setFiltro('TODAS')}
            className={cn('px-3 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors',
              filtro === 'TODAS' ? 'bg-primary-500 text-white' : 'bg-dark-700 text-white/50 hover:text-white')}>
            Todas
          </button>
          {TIPOS_ALERTA.map(tipo => (
            <button key={tipo.valor} onClick={() => setFiltro(tipo.valor)}
              className={cn('px-3 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-1',
                filtro === tipo.valor ? 'bg-primary-500 text-white' : 'bg-dark-700 text-white/50 hover:text-white')}>
              {tipo.emoji} {tipo.label}
            </button>
          ))}
        </div>

        {/* Lista */}
        {vista === 'lista' && (
          cargando ? (
            <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
          ) : alertasFiltradas.length === 0 ? (
            <div className="text-center py-12">
              <AlertTriangle className="w-10 h-10 text-white/20 mx-auto mb-3" />
              <p className="text-white/40">No hay alertas activas en este momento</p>
              <p className="text-white/20 text-sm mt-1">Sé el primero en reportar una novedad</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alertasFiltradas.map(alerta => {
                const tipoInfo = getTipoInfo(alerta.tipo)
                const miVoto   = votosLocales[alerta.id]
                const cercana  = alerta.distancia !== null && alerta.distancia <= 2
                return (
                  <div key={alerta.id} className={cn('card border',
                    cercana ? 'border-red-500/40 bg-red-500/5' : 'border-white/10')}>
                    <div className="flex items-start gap-3">
                      <span className="text-2xl shrink-0">{tipoInfo.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn('badge border text-xs', tipoInfo.color)}>{tipoInfo.label}</span>
                          {alerta.verificada && (
                            <span className="badge bg-accent-500/20 text-accent-300 border border-accent-500/20">✓ Verificada</span>
                          )}
                          {cercana && (
                            <span className="badge bg-red-500/20 text-red-300 border border-red-500/30">📍 Cerca de ti</span>
                          )}
                        </div>
                        <h3 className="text-white font-semibold text-sm mt-1">{alerta.titulo}</h3>
                        <p className="text-white/50 text-xs mt-0.5 line-clamp-2">{alerta.descripcion}</p>
                        {alerta.sentido && (
                          <span className={`inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-lg ${
                            alerta.sentido === 'MISMO'
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-yellow-500/20 text-yellow-300'
                          }`}>
                            {alerta.sentido === 'MISMO' ? '⬆️ Tu mismo sentido' : '↔️ Sentido contrario'}
                          </span>
                        )}
                        {/* Botón Ver en mapa para retenes con coordenadas */}
                        {alerta.tipo === 'CONTROL_POLICIAL' && alerta.lat && alerta.lng && (
                          <div className="mt-2 rounded-xl overflow-hidden border border-yellow-500/30" style={{ height: 150 }}>
                            <iframe
                              src={`https://maps.google.com/maps?q=${alerta.lat},${alerta.lng}&z=16&output=embed`}
                              width="100%" height="150" style={{ border: 0 }}
                              loading="lazy" title="Ubicación retén"
                            />
                          </div>
                        )}
                        <div className="flex items-center gap-3 mt-1 flex-wrap">
                          {alerta.distancia !== null && (
                            <span className="text-primary-400 text-xs font-semibold">📍 {alerta.distancia.toFixed(1)} km</span>
                          )}
                          {alerta.created_at && (
                            <span className="text-white/20 text-xs flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(alerta.created_at).toLocaleDateString('es-CO')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end mt-3 pt-3 border-t border-white/5 gap-2">
                      <button onClick={() => votar(alerta, 'util')} disabled={!!miVoto}
                        className={cn('flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors',
                          miVoto === 'util' ? 'text-accent-400 bg-accent-500/10' :
                          miVoto ? 'text-white/20 cursor-not-allowed' : 'text-white/40 hover:text-accent-400 hover:bg-accent-500/10')}>
                        <ThumbsUp className="w-3 h-3" /> {alerta.votos_util || 0}
                      </button>
                      <button onClick={() => votar(alerta, 'noUtil')} disabled={!!miVoto}
                        className={cn('flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors',
                          miVoto === 'noUtil' ? 'text-red-400 bg-red-500/10' :
                          miVoto ? 'text-white/20 cursor-not-allowed' : 'text-white/40 hover:text-red-400 hover:bg-red-500/10')}>
                        <ThumbsDown className="w-3 h-3" /> {alerta.votos_no_util || 0}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        )}
      </div>
      </PagoRequerido>
    </DashboardLayout>
  )
}
