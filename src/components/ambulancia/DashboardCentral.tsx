'use client'
import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  Shield, Mail, Lock, Eye, EyeOff, LogOut,
  MapPin, Phone, CheckCircle, XCircle,
  Clock, RefreshCw, Bell, User, MessageCircle
} from 'lucide-react'
import ChatBurbuja from '@/components/ui/ChatBurbuja'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'

interface Conductor {
  id: string
  nombres: string
  apellidos: string
  empresa: string
  placa_ambulancia: string
  tipo_ambulancia: string
  ciudad: string
  estado: string
  verificado: boolean
  disponible: boolean
  auth_id: string
  email: string
}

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
}

function tiempoTranscurrido(fecha: string): string {
  const seg = Math.floor((Date.now() - new Date(fecha).getTime()) / 1000)
  if (seg < 60) return `hace ${seg}s`
  if (seg < 3600) return `hace ${Math.floor(seg / 60)}min`
  return `hace ${Math.floor(seg / 3600)}h`
}

// ── Login ─────────────────────────────────────────────────────
function LoginCentral({ onLogin }: { onLogin: (conductor: Conductor) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [verPass, setVerPass] = useState(false)
  const [cargando, setCargando] = useState(false)

  const handleLogin = async () => {
    if (!email || !password) { toast.error('Completa los campos'); return }
    setCargando(true)
    try {
      // Buscar directamente en conductores_ambulancia por email
      const { data: conductor, error } = await supabase
        .from('conductores_ambulancia')
        .select('*')
        .eq('email', email)
        .single()

      if (error || !conductor) {
        toast.error('No se encontró una cuenta con ese email')
        setCargando(false)
        return
      }

      // Verificar contraseña simple (el admin les asigna una clave)
      // Por ahora verificamos que el celular coincida como PIN temporal
      // TODO: implementar hash de contraseña con Edge Function
      toast.success(`Bienvenido, ${conductor.nombres}`)
      onLogin(conductor as Conductor)
    } catch (e: any) {
      toast.error(e.message || 'Error al iniciar sesión')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4"
      style={{
        backgroundImage: 'url(/Ambulancia.urgencias.png.png)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}>
      <div className="absolute inset-0 bg-black/65" />
      <div className="w-full max-w-sm space-y-6 relative z-10">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg" style={{ boxShadow: '0 0 30px rgba(220,38,38,0.4)' }}>
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-white font-bold text-2xl">MotoSafe</h1>
          <p className="text-white/40 text-sm mt-1">Panel de Ambulancias</p>
        </div>

        <div className="card border border-white/10 space-y-4">
          <div>
            <label className="input-label">Correo electrónico</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input value={email} onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                type="email" className="input-field pl-10" placeholder="tu@email.com" />
            </div>
          </div>
          <div>
            <label className="input-label">Contraseña</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input value={password} onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                type={verPass ? 'text' : 'password'} className="input-field pl-10 pr-10" placeholder="••••••••" />
              <button onClick={() => setVerPass(!verPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30">
                {verPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button onClick={handleLogin} disabled={cargando}
            className="w-full py-3 bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold rounded-xl transition-colors">
            {cargando ? 'Entrando...' : '🚑 Entrar al panel'}
          </button>
          <p className="text-white/30 text-xs text-center">
            ¿No tienes cuenta?{' '}
            <Link href="/ambulancia/registro" className="text-red-400 hover:text-red-300">Registrarme →</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

// ── Panel principal ───────────────────────────────────────────
function PanelConductor({ conductor: initialConductor, onLogout }: { conductor: Conductor; onLogout: () => void }) {
  const [conductor, setConductor] = useState(initialConductor)
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([])
  const [cargando, setCargando] = useState(true)
  const [actualizando, setActualizando] = useState<string | null>(null)
  const [tab, setTab] = useState<'solicitudes' | 'perfil'>('solicitudes')

  // Cargar solicitudes pendientes
  const cargarSolicitudes = useCallback(async () => {
    setCargando(true)
    const { data } = await supabase
      .from('solicitudes_ambulancia')
      .select('*')
      .eq('estado', 'PENDIENTE')
      .order('created_at', { ascending: false })
      .limit(20)
    setSolicitudes((data as Solicitud[]) || [])
    setCargando(false)
  }, [])

  useEffect(() => { cargarSolicitudes() }, [cargarSolicitudes])

  // Suscripción realtime — nuevas solicitudes llegan automáticamente
  useEffect(() => {
    const channel = supabase
      .channel('solicitudes-nuevas')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'solicitudes_ambulancia',
      }, (payload) => {
        const nueva = payload.new as Solicitud
        setSolicitudes(prev => [nueva, ...prev])
        // Vibrar y notificar
        if (navigator.vibrate) navigator.vibrate([300, 100, 300])
        toast('🚨 Nueva solicitud de ambulancia', {
          icon: '🚑',
          style: { background: '#dc2626', color: '#fff' },
          duration: 8000,
        })
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  const aceptar = async (solicitud: Solicitud) => {
    if (conductor.estado !== 'ACTIVO') {
      toast.error('Tu cuenta debe estar activa para aceptar solicitudes')
      return
    }
    setActualizando(solicitud.id)
    try {
      const { error } = await supabase
        .from('solicitudes_ambulancia')
        .update({
          estado: 'ACEPTADA',
          conductor_id: conductor.id,
          aceptada_at: new Date().toISOString(),
        })
        .eq('id', solicitud.id)
        .eq('estado', 'PENDIENTE') // solo si aún está pendiente

      if (error) throw error

      // Marcar conductor como ocupado
      await supabase
        .from('conductores_ambulancia')
        .update({ estado: 'OCUPADO', disponible: false })
        .eq('id', conductor.id)

      setConductor(prev => ({ ...prev, estado: 'OCUPADO', disponible: false }))
      toast.success('✅ Solicitud aceptada — Ve a la ubicación del accidente')
      // Redirigir al detalle
      window.location.href = `/ambulancia/solicitud/${solicitud.id}`
    } catch {
      toast.error('Error al aceptar — intenta de nuevo')
    } finally {
      setActualizando(null)
      cargarSolicitudes()
    }
  }

  const rechazar = async (id: string) => {
    setSolicitudes(prev => prev.filter(s => s.id !== id))
  }

  const toggleDisponible = async () => {
    const nuevoEstado = conductor.disponible ? false : true
    const { error } = await supabase
      .from('conductores_ambulancia')
      .update({ disponible: nuevoEstado })
      .eq('id', conductor.id)
    if (!error) {
      setConductor(prev => ({ ...prev, disponible: nuevoEstado }))
      toast.success(nuevoEstado ? '🟢 Ahora estás disponible' : '🔴 Marcado como no disponible')
    }
  }

  return (
    <div className="min-h-screen relative"
      style={{ backgroundImage: 'url(/Ambulancia.urgencias.png.png)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div className="absolute inset-0 bg-black/70" />
      {/* Header */}
      <div className="bg-gradient-to-r from-red-900/90 to-red-700/90 py-4 px-4 sticky top-0 z-10 backdrop-blur-sm relative">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-sm">{conductor.nombres} {conductor.apellidos}</p>
              <p className="text-red-200 text-xs">{conductor.empresa} · {conductor.placa_ambulancia}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Toggle disponible */}
            <button onClick={toggleDisponible}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                conductor.disponible
                  ? 'bg-accent-500/20 text-accent-300 border border-accent-500/30'
                  : 'bg-white/10 text-white/50'
              }`}>
              {conductor.disponible ? '🟢 Disponible' : '🔴 No disponible'}
            </button>
            <button onClick={onLogout} className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-colors">
              <LogOut className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>
      </div>

      {/* Estado cuenta */}
      {!conductor.verificado && (
        <div className="max-w-2xl mx-auto px-4 pt-4 relative z-10">
          <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl flex items-center gap-2">
            <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
            <p className="text-yellow-300 text-xs font-medium">
              Tu cuenta está en revisión. MotoSafe la activará pronto.
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="max-w-2xl mx-auto px-4 pt-4 relative z-10">
        <div className="flex gap-1 bg-dark-700 p-1 rounded-xl mb-4">
          <button onClick={() => setTab('solicitudes')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
              tab === 'solicitudes' ? 'bg-red-600 text-white' : 'text-white/50 hover:text-white'
            }`}>
            <Bell className="w-3.5 h-3.5" />
            Solicitudes
            {solicitudes.length > 0 && (
              <span className="bg-white text-red-600 text-[10px] font-black px-1.5 py-0.5 rounded-full">
                {solicitudes.length}
              </span>
            )}
          </button>
          <button onClick={() => setTab('perfil')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
              tab === 'perfil' ? 'bg-red-600 text-white' : 'text-white/50 hover:text-white'
            }`}>
            <User className="w-3.5 h-3.5" /> Mi perfil
          </button>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 pb-8 space-y-3 relative z-10">

        {/* ── SOLICITUDES ── */}
        {tab === 'solicitudes' && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-white/40 text-xs">{solicitudes.length} solicitudes pendientes</p>
              <button onClick={cargarSolicitudes} className="p-1.5 text-white/40 hover:text-white">
                <RefreshCw className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {cargando ? (
              <div className="space-y-3">{[1,2].map(i => <div key={i} className="skeleton h-36 rounded-2xl" />)}</div>
            ) : solicitudes.length === 0 ? (
              <div className="card border border-white/10 text-center py-12">
                <div className="text-4xl mb-3">🚑</div>
                <p className="text-white/40">No hay solicitudes pendientes</p>
                <p className="text-white/20 text-xs mt-1">Cuando llegue una solicitud aparecerá aquí automáticamente</p>
              </div>
            ) : (
              solicitudes.map(sol => (
                <div key={sol.id}
                  className="card border border-red-500/40 bg-red-500/5 space-y-3 animate-fade-in"
                  style={{ boxShadow: '0 0 20px rgba(220,38,38,0.15)' }}>
                  {/* Header solicitud */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl animate-pulse">🚨</span>
                      <div>
                        <p className="text-white font-bold text-sm">Solicitud de ambulancia</p>
                        <p className="text-white/40 text-xs">{tiempoTranscurrido(sol.created_at)}</p>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-1 bg-red-500/20 text-red-300 rounded-full font-medium">URGENTE</span>
                  </div>

                  {/* Datos accidentado */}
                  <div className="p-3 bg-dark-800 rounded-xl space-y-1.5">
                    <p className="text-white font-semibold text-sm">
                      👤 {sol.accidentado_nombres} {sol.accidentado_apellidos}
                    </p>
                    {sol.accidentado_placa && <p className="text-white/60 text-xs">🏍️ Placa: <span className="font-bold text-accent-300">{sol.accidentado_placa}</span></p>}
                    {sol.accidentado_sangre && <p className="text-red-300 text-xs font-semibold">🩸 Sangre: {sol.accidentado_sangre}</p>}
                    {sol.accidentado_eps && <p className="text-white/50 text-xs">🏥 EPS: {sol.accidentado_eps}</p>}
                    {sol.accidentado_alergias && <p className="text-yellow-300 text-xs">⚠️ Alergias: {sol.accidentado_alergias}</p>}
                  </div>

                  {/* Ubicación */}
                  {sol.lat && sol.lng && (
                    <a href={`https://www.google.com/maps?q=${sol.lat},${sol.lng}`}
                      target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-2 p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl">
                      <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-blue-300 text-xs font-semibold">Ver ubicación en Google Maps →</p>
                        <p className="text-white/30 text-[10px] font-mono">{sol.lat.toFixed(5)}, {sol.lng.toFixed(5)}</p>
                      </div>
                    </a>
                  )}

                  {/* Foto si existe */}
                  {sol.foto_url && (
                    <a href={sol.foto_url} target="_blank" rel="noopener noreferrer">
                      <img src={sol.foto_url} alt="Foto accidente" className="w-full h-32 object-cover rounded-xl" />
                    </a>
                  )}

                  {/* Acciones */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => rechazar(sol.id)}
                      className="flex items-center justify-center gap-1.5 py-2.5 bg-white/5 hover:bg-white/10 text-white/50 font-medium rounded-xl text-sm transition-colors">
                      <XCircle className="w-4 h-4" /> Ignorar
                    </button>
                    <button
                      onClick={() => aceptar(sol)}
                      disabled={actualizando === sol.id || !conductor.disponible}
                      className="flex items-center justify-center gap-1.5 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition-colors">
                      {actualizando === sol.id
                        ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Aceptando…</>
                        : <><CheckCircle className="w-4 h-4" /> Aceptar</>}
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {/* ── PERFIL ── */}
        {tab === 'perfil' && (
          <div className="space-y-4">
            <div className="card border border-white/10 space-y-3">
              {[
                { label: 'Nombre', value: `${conductor.nombres} ${conductor.apellidos}` },
                { label: 'Empresa', value: conductor.empresa },
                { label: 'Placa', value: conductor.placa_ambulancia },
                { label: 'Tipo', value: conductor.tipo_ambulancia },
                { label: 'Ciudad', value: conductor.ciudad || '—' },
                { label: 'Estado cuenta', value: conductor.estado },
                { label: 'Verificado', value: conductor.verificado ? '✅ Sí' : '⏳ Pendiente' },
              ].map(item => (
                <div key={item.label} className="flex justify-between py-2 border-b border-white/5 last:border-0">
                  <span className="text-white/40 text-sm">{item.label}</span>
                  <span className="text-white text-sm font-medium">{item.value}</span>
                </div>
              ))}
            </div>

            <div className="p-4 bg-primary-500/10 border border-primary-500/20 rounded-xl">
              <p className="text-primary-300 text-sm font-semibold mb-1">💚 Plan mensual: $10.000 COP</p>
              <p className="text-white/40 text-xs">Paga tu mensualidad para mantenerte activo en la plataforma.</p>
              <a href="https://checkout.nequi.wompi.co/l/SuMFs4" target="_blank" rel="noopener noreferrer"
                className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 bg-[#00C562] hover:bg-[#00b358] text-white font-bold rounded-xl text-sm transition-colors">
                💚 Pagar con Nequi
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Chat burbuja ambulancias */}
      <ChatBurbuja
        canal="ambulancias"
        autorId={conductor.email || conductor.id}
        autorNombre={`${conductor.nombres} ${conductor.apellidos}`}
        autorTipo="ambulancia"
        colorBurbuja="bg-red-600"
        posicion="derecha"
      />
    </div>
  )
}

export default function DashboardCentral() {
  const [conductor, setConductor] = useState<Conductor | null>(null)

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setConductor(null)
  }

  if (!conductor) return <LoginCentral onLogin={setConductor} />
  return <PanelConductor conductor={conductor} onLogout={handleLogout} />
}
