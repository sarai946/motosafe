'use client'
import React, { useEffect, useState } from 'react'
import { AlertTriangle, Locate } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'
import PagoRequerido from '@/components/ui/PagoRequerido'

// ── Categorías con búsqueda en Google Maps ───────────────────
const TIPOS = [
  { valor: 'TODOS',             label: 'Todos',        emoji: '📍', busqueda: 'servicios para motos' },
  { valor: 'GASOLINERA',        label: 'Gasolineras',  emoji: '⛽', busqueda: 'gasolinera estacion de servicio' },
  { valor: 'TALLER',            label: 'Talleres',     emoji: '🔧', busqueda: 'taller motos motocicletas' },
  { valor: 'MONTALLANTAS',      label: 'Montallantas', emoji: '🔄', busqueda: 'montallantas llantas motos' },
  { valor: 'REPUESTOS',         label: 'Repuestos',    emoji: '⚙️', busqueda: 'repuestos accesorios motos' },
  { valor: 'GRUA',              label: 'Grúas',        emoji: '🚛', busqueda: 'grua asistencia vehiculos' },
  { valor: 'PARQUEADERO',       label: 'Parqueaderos', emoji: '🅿️', busqueda: 'parqueadero motos' },
  { valor: 'CENTRO_ASISTENCIA', label: 'Asistencia',   emoji: '🏥', busqueda: 'centro asistencia mecanico motos' },
]

export default function MapaPage() {
  const [ubicacion, setUbicacion]       = useState<{ lat: number; lng: number } | null>(null)
  const [gpsEstado, setGpsEstado]       = useState<'solicitando' | 'activo' | 'denegado'>('solicitando')
  const [ciudadManual, setCiudadManual] = useState('')
  const [filtroTipo, setFiltroTipo]     = useState('GASOLINERA')

  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsEstado('denegado')
      setUbicacion({ lat: 4.711, lng: -74.0721 })
      return
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        setUbicacion({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setGpsEstado('activo')
      },
      () => setGpsEstado('denegado'),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }, [])

  const usarCiudad = () => {
    const coords: Record<string, { lat: number; lng: number }> = {
      'bogota': { lat: 4.711, lng: -74.0721 }, 'bogotá': { lat: 4.711, lng: -74.0721 },
      'medellin': { lat: 6.2442, lng: -75.5812 }, 'medellín': { lat: 6.2442, lng: -75.5812 },
      'cali': { lat: 3.4516, lng: -76.5319 }, 'barranquilla': { lat: 10.9685, lng: -74.7813 },
      'cartagena': { lat: 10.3910, lng: -75.4794 }, 'bucaramanga': { lat: 7.1193, lng: -73.1227 },
      'villavicencio': { lat: 4.1420, lng: -73.6266 }, 'soacha': { lat: 4.5793, lng: -74.2177 },
    }
    const c = coords[ciudadManual.toLowerCase().trim()]
    if (c) { setUbicacion(c); setGpsEstado('activo') }
    else toast.error('Ciudad no encontrada. Prueba: Bogotá, Medellín, Cali...')
  }

  // Genera URL del iframe con búsqueda en OpenStreetMap
  const getMapUrl = () => {
    const tipo = TIPOS.find(t => t.valor === filtroTipo) || TIPOS[0]
    if (!ubicacion) return ''
    const { lat, lng } = ubicacion
    const q = encodeURIComponent(tipo.busqueda)
    // Usar Google Maps sin embed - abrir búsqueda directa
    return `https://maps.google.com/maps?q=${q}&ll=${lat},${lng}&z=15&output=embed`
  }

  // Abre Google Maps en nueva pestaña para ver más resultados
  const abrirEnGoogleMaps = () => {
    const tipo = TIPOS.find(t => t.valor === filtroTipo) || TIPOS[0]
    if (!ubicacion) return
    const { lat, lng } = ubicacion
    const q = encodeURIComponent(tipo.busqueda)
    window.open(`https://www.google.com/maps/search/${q}/@${lat},${lng},15z`, '_blank')
  }

  return (
    <DashboardLayout>
      <PagoRequerido>
      <div className="flex flex-col h-full overflow-hidden p-4 md:p-6 gap-3">

        {/* Header */}
        <div className="flex-shrink-0 space-y-3">
          <div>
            <h1 className="text-white font-display font-bold text-2xl">Mapa motero</h1>
            <p className="text-white/40 text-xs mt-0.5 flex items-center gap-1.5">
              {gpsEstado === 'activo' && <><span className="w-2 h-2 bg-green-400 rounded-full inline-block" /> GPS activo</>}
              {gpsEstado === 'solicitando' && '📍 Obteniendo ubicación...'}
              {gpsEstado === 'denegado' && <><AlertTriangle className="w-3 h-3 text-yellow-400" /> GPS no disponible</>}
            </p>
          </div>

          {/* Input ciudad manual */}
          {gpsEstado === 'denegado' && (
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
              <p className="text-yellow-300 text-xs mb-2">⚠️ Activa el GPS o escribe tu ciudad</p>
              <div className="flex gap-2">
                <input value={ciudadManual} onChange={e => setCiudadManual(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && usarCiudad()}
                  className="input-field text-sm py-2 flex-1" placeholder="Bogotá, Medellín, Cali..." />
                <button onClick={usarCiudad} className="btn-primary py-2 px-4 text-sm flex items-center gap-1">
                  <Locate className="w-3 h-3" /> Buscar
                </button>
              </div>
            </div>
          )}

          {/* Categorías */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {TIPOS.map(t => (
              <button key={t.valor} onClick={() => setFiltroTipo(t.valor)}
                className={cn(
                  'flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors shrink-0',
                  filtroTipo === t.valor ? 'bg-primary-500 text-white' : 'bg-dark-700 text-white/50 hover:text-white'
                )}>
                {t.emoji} {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mapa Google Maps iframe */}
        <div className="flex-1 rounded-2xl overflow-hidden border border-white/10 min-h-[400px] relative">
          {ubicacion ? (
            <>
              <iframe
                key={`${filtroTipo}-${ubicacion.lat}-${ubicacion.lng}`}
                src={getMapUrl()}
                width="100%"
                height="100%"
                style={{ border: 0, minHeight: 400 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Mapa motero"
              />
              {/* Botón abrir en Google Maps */}
              <button
                onClick={abrirEnGoogleMaps}
                className="absolute bottom-4 right-4 bg-white text-dark-900 font-semibold text-sm px-4 py-2 rounded-xl shadow-lg hover:bg-gray-100 transition-colors flex items-center gap-2"
              >
                🗺️ Abrir en Google Maps
              </button>
            </>
          ) : (
            <div className="w-full h-full bg-dark-700 flex items-center justify-center">
              <div className="text-center">
                <div className="w-10 h-10 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-white/40 text-sm">Obteniendo ubicación...</p>
              </div>
            </div>
          )}
        </div>
      </div>
      </PagoRequerido>
    </DashboardLayout>
  )
}
