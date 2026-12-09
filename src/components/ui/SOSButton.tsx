'use client'
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'
import { useSuscripcion } from '@/hooks/useSuscripcion'
import PlanesModal from '@/components/ui/PlanesModal'
import { useAuth } from '@/context/AuthContext'

type Paso = 'cerrado' | 'menu' | 'reten_sentido' | 'reten_ok' | 'ambulancia_solicitando' | 'ambulancia_ok'

interface Props {
  userId?: string
}

export default function SOSButton({ userId }: Props) {
  const { user } = useAuth()
  const { tieneAcceso, recargar } = useSuscripcion()
  const [paso, setPaso] = useState<Paso>('cerrado')
  const [ubicacion, setUbicacion] = useState<{ lat: number; lng: number } | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [solicitudId, setSolicitudId] = useState<string | null>(null)
  const [mostrarPlanes, setMostrarPlanes] = useState(false)

  const obtenerUbicacion = (): Promise<{ lat: number; lng: number } | null> =>
    new Promise(resolve => {
      if (!navigator.geolocation) { resolve(null); return }
      navigator.geolocation.getCurrentPosition(
        pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 8000 }
      )
    })

  const abrirMenu = async () => {
    setPaso('menu')
    // Obtener ubicación en segundo plano
    const loc = await obtenerUbicacion()
    if (loc) setUbicacion(loc)
  }

  const solicitarAmbulancia = async () => {
    setPaso('ambulancia_solicitando')
    setGuardando(true)
    try {
      // 1. Obtener GPS
      const loc = ubicacion || await obtenerUbicacion()

      // 2. Obtener perfil del usuario para datos médicos
      let datosAccidentado: any = {
        accidentado_user_id: userId || 'anonimo',
        accidentado_nombres: user?.displayName?.split(' ')[0] || 'Motociclista',
        accidentado_apellidos: user?.displayName?.split(' ').slice(1).join(' ') || '',
      }

      if (userId) {
        const { data: perfilDb } = await supabase
          .from('perfiles')
          .select('nombres, apellidos')
          .eq('user_id', (await supabase.from('usuarios').select('id').eq('auth_id', userId).single()).data?.id)
          .single()

        const { data: motoDb } = await supabase
          .from('motocicletas')
          .select('placa')
          .eq('user_id', (await supabase.from('usuarios').select('id').eq('auth_id', userId).single()).data?.id)
          .single()

        const { data: medDb } = await supabase
          .from('info_medica')
          .select('grupo_sanguineo, eps, alergias, condiciones_medicas')
          .eq('user_id', (await supabase.from('usuarios').select('id').eq('auth_id', userId).single()).data?.id)
          .single()

        if (perfilDb) {
          datosAccidentado.accidentado_nombres = perfilDb.nombres
          datosAccidentado.accidentado_apellidos = perfilDb.apellidos
        }
        if (motoDb) datosAccidentado.accidentado_placa = motoDb.placa
        if (medDb) {
          datosAccidentado.accidentado_sangre = medDb.grupo_sanguineo
          datosAccidentado.accidentado_eps = medDb.eps
          datosAccidentado.accidentado_alergias = medDb.alergias
        }
      }

      // 3. Crear solicitud en Supabase
      const mapsUrl = loc ? `https://www.google.com/maps?q=${loc.lat},${loc.lng}` : null
      const { data: nuevaSolicitud, error } = await supabase
        .from('solicitudes_ambulancia')
        .insert({
          ...datosAccidentado,
          lat: loc?.lat || null,
          lng: loc?.lng || null,
          maps_url: mapsUrl,
          estado: 'PENDIENTE',
        })
        .select('id')
        .single()

      if (error) throw error

      setSolicitudId(nuevaSolicitud.id)
      setPaso('ambulancia_ok')

      toast('🚑 Solicitud enviada a ambulancias cercanas', {
        style: { background: '#dc2626', color: '#fff' },
        duration: 4000,
      })
    } catch (err) {
      console.error(err)
      toast.error('Error al solicitar ambulancia')
      setPaso('menu')
    } finally {
      setGuardando(false)
    }
  }

  const reportarReten = async (sentido: 'MISMO' | 'CONTRARIO') => {
    setGuardando(true)
    try {
      const loc = ubicacion || await obtenerUbicacion()
      if (!loc) { toast.error('No se pudo obtener la ubicación'); setGuardando(false); return }

      const { error } = await supabase.from('alertas_viales').insert({
        tipo: 'CONTROL_POLICIAL',
        titulo: sentido === 'MISMO' ? '⚠️ Retén en tu sentido' : '⚠️ Retén en sentido contrario',
        descripcion: sentido === 'MISMO'
          ? 'Retén policial en tu mismo sentido de circulación — ¡Precaución!'
          : 'Retén policial en sentido contrario — Sin novedad para ti',
        lat: loc.lat,
        lng: loc.lng,
        sentido,
        reportado_por: userId || 'anonimo',
        verificada: false,
        activa: true,
        votos_util: 0,
        votos_no_util: 0,
      })

      if (error) throw error
      setPaso('reten_ok')
      setUbicacion(loc)

      // Enviar notificación push — abre Google Maps con el pin del retén
      const sentidoTexto = sentido === 'MISMO' ? '⬆️ Tu mismo sentido — ¡Precaución!' : '↔️ Sentido contrario'
      const mapsUrl = `https://maps.google.com/maps?q=🚔+RETÉN!&ll=${loc.lat},${loc.lng}&z=17`
      fetch('/api/push/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: '🚔 Retén policial cerca',
          body: sentidoTexto,
          url: mapsUrl,
          tag: 'reten',
          urgent: sentido === 'MISMO',
        }),
      }).catch(() => {})
    } catch {
      toast.error('Error al reportar el retén')
      setPaso('cerrado')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      {/* ── Modal de planes (desde SOS si no tiene acceso) ── */}
      {mostrarPlanes && (
        <PlanesModal
          onClose={() => setMostrarPlanes(false)}
          authId={user?.uid}
          onSuscripcionActiva={() => { recargar(); setMostrarPlanes(false) }}
        />
      )}

      {/* ── Overlay oscuro ── */}
      {paso !== 'cerrado' && (
        <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setPaso('cerrado')} />
      )}

      {/* ── Panel de selección ── */}
      {paso === 'menu' && (
        <div className="fixed left-0 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-3 pl-2">
          {/* Ambulancia — siempre disponible */}
          <button
            onClick={solicitarAmbulancia}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-3 rounded-r-2xl shadow-xl transition-all active:scale-95"
            style={{ boxShadow: '0 0 15px rgba(220,38,38,0.5)' }}
          >
            <span className="text-2xl">🚑</span>
            <span className="text-sm">Ambulancia</span>
          </button>

          {/* Retén — requiere plan */}
          {tieneAcceso ? (
            <button
              onClick={() => setPaso('reten_sentido')}
              className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-500 text-white font-bold px-4 py-3 rounded-r-2xl shadow-xl transition-all active:scale-95"
            >
              <span className="text-2xl">🚔</span>
              <span className="text-sm">Retén</span>
            </button>
          ) : (
            <button
              onClick={() => { setPaso('cerrado'); setMostrarPlanes(true) }}
              className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white/50 font-bold px-4 py-3 rounded-r-2xl shadow-xl transition-all"
            >
              <span className="text-2xl grayscale">🚔</span>
              <span className="text-sm">🔒 Retén</span>
            </button>
          )}

          {/* Retenes activos — requiere plan */}
          {tieneAcceso ? (
            <button
              onClick={() => { window.location.href = '/dashboard/alertas?tipo=CONTROL_POLICIAL'; setPaso('cerrado') }}
              className="flex items-center gap-2 bg-blue-700 hover:bg-blue-600 text-white font-bold px-4 py-3 rounded-r-2xl shadow-xl transition-all active:scale-95"
            >
              <span className="text-2xl">🗺️</span>
              <span className="text-sm">Retenes</span>
            </button>
          ) : (
            <button
              onClick={() => { setPaso('cerrado'); setMostrarPlanes(true) }}
              className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white/50 font-bold px-4 py-3 rounded-r-2xl shadow-xl transition-all"
            >
              <span className="text-2xl grayscale">🗺️</span>
              <span className="text-sm">🔒 Retenes</span>
            </button>
          )}

          {/* Apoyo Motero — requiere plan */}
          {tieneAcceso ? (
            <button
              onClick={() => { window.location.href = '/dashboard/comunidad'; setPaso('cerrado') }}
              className="flex items-center gap-2 bg-green-700 hover:bg-green-600 text-white font-bold px-4 py-3 rounded-r-2xl shadow-xl transition-all active:scale-95"
            >
              <span className="text-2xl">🏍️</span>
              <span className="text-sm">Apoyo Motero</span>
            </button>
          ) : (
            <button
              onClick={() => { setPaso('cerrado'); setMostrarPlanes(true) }}
              className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white/50 font-bold px-4 py-3 rounded-r-2xl shadow-xl transition-all"
            >
              <span className="text-2xl grayscale">🏍️</span>
              <span className="text-sm">🔒 Apoyo Motero</span>
            </button>
          )}
        </div>
      )}

      {/* ── Solicitando ambulancia ── */}
      {paso === 'ambulancia_solicitando' && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-72">
          <div className="bg-dark-800 border border-red-500/40 rounded-2xl p-6 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 border-4 border-red-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-white font-bold text-lg">Solicitando ambulancia...</p>
            <p className="text-white/40 text-xs">Obteniendo tu ubicación y notificando unidades cercanas</p>
          </div>
        </div>
      )}

      {/* ── Ambulancia solicitada OK ── */}
      {paso === 'ambulancia_ok' && solicitudId && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-80">
          <div className="bg-dark-800 border border-red-500/40 rounded-2xl p-5 shadow-2xl text-center space-y-3">
            <p className="text-4xl">🚑</p>
            <p className="text-white font-bold text-lg">¡Solicitud enviada!</p>
            <p className="text-white/50 text-sm">Las ambulancias más cercanas fueron notificadas. Una de ellas aceptará tu solicitud en breve.</p>
            <a
              href={`/ambulancia/solicitud/${solicitudId}`}
              className="w-full block py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors"
            >
              Ver estado de la solicitud →
            </a>
            <button onClick={() => setPaso('cerrado')} className="w-full py-2 text-white/30 text-xs">
              Cerrar
            </button>
          </div>
        </div>
      )}
      {paso === 'reten_sentido' && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-80">
          <div className="bg-dark-800 border border-yellow-500/30 rounded-2xl p-5 shadow-2xl">
            <p className="text-white font-bold text-center text-base mb-1">🚔 Reportar Retén</p>
            <p className="text-white/50 text-xs text-center mb-4">¿En qué sentido está el retén?</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => reportarReten('MISMO')}
                disabled={guardando}
                className="flex flex-col items-center gap-2 p-4 bg-red-600/20 border-2 border-red-500/50 hover:border-red-500 rounded-2xl transition-all active:scale-95 disabled:opacity-50"
              >
                <span className="text-3xl">⬆️</span>
                <span className="text-white font-bold text-sm text-center">Mi mismo sentido</span>
                <span className="text-red-300 text-xs text-center">¡Precaución!</span>
              </button>
              <button
                onClick={() => reportarReten('CONTRARIO')}
                disabled={guardando}
                className="flex flex-col items-center gap-2 p-4 bg-yellow-500/20 border-2 border-yellow-500/50 hover:border-yellow-500 rounded-2xl transition-all active:scale-95 disabled:opacity-50"
              >
                <span className="text-3xl">↔️</span>
                <span className="text-white font-bold text-sm text-center">Sentido contrario</span>
                <span className="text-yellow-300 text-xs text-center">Sin novedad</span>
              </button>
            </div>
            <button onClick={() => setPaso('menu')} className="w-full mt-3 py-2 text-white/40 text-xs">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* ── Confirmación retén ── */}
      {paso === 'reten_ok' && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-72">
          <div className="bg-dark-800 border border-yellow-500/30 rounded-2xl p-5 shadow-2xl text-center">
            <p className="text-3xl mb-2">✅</p>
            <p className="text-white font-bold mb-1">¡Retén reportado!</p>
            <p className="text-white/50 text-xs mb-1">Tu ubicación fue registrada.</p>
            {ubicacion && (
              <a
                href={`https://www.google.com/maps?q=${ubicacion.lat},${ubicacion.lng}`}
                target="_blank" rel="noopener noreferrer"
                className="text-primary-400 text-xs underline block mb-3"
              >
                Ver en Google Maps →
              </a>
            )}
            <p className="text-white/40 text-xs mb-3">
              Los motociclistas cercanos recibirán la alerta automáticamente.
            </p>
            <button onClick={() => setPaso('cerrado')} className="btn-primary py-2 px-6 text-sm">
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* ── Botón SOS principal ── */}
      <div className="fixed left-0 top-1/2 -translate-y-1/2 z-50">
        <button
          onClick={() => paso === 'cerrado' ? abrirMenu() : setPaso('cerrado')}
          className={`w-14 h-14 rounded-r-full flex items-center justify-center font-black text-white text-sm shadow-2xl transition-all duration-300 ${
            paso !== 'cerrado'
              ? 'bg-gray-700'
              : 'bg-red-600 hover:bg-red-500 animate-pulse'
          }`}
          style={{
            boxShadow: paso === 'cerrado' ? '0 0 20px rgba(220,38,38,0.6)' : 'none',
          }}
        >
          {paso !== 'cerrado' ? '✕' : 'SOS'}
        </button>
      </div>
    </>
  )
}
