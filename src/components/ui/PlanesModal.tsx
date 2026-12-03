'use client'
import React, { useState, useEffect } from 'react'
import { X, Zap, Calendar, Crown, Gift, ExternalLink, CheckCircle, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'

interface PlanesModalProps {
  onClose: () => void
  authId?: string          // user.uid = auth_id de Supabase
  nombreUsuario?: string
  onSuscripcionActiva?: () => void  // callback para refrescar el dashboard
}

const NEQUI_NUMERO = '3017026198'

const PLANES = [
  {
    id: 'diario',
    plan: 'DIARIO' as const,
    label: 'Diario',
    precio: 2000,
    dias: 1,
    icono: Zap,
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10',
    border: 'border-yellow-500/30',
    borderHover: 'hover:border-yellow-400',
    glow: 'rgba(234,179,8,0.3)',
  },
  {
    id: 'semanal',
    plan: 'SEMANAL' as const,
    label: 'Semanal',
    precio: 5000,
    dias: 7,
    icono: Calendar,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/30',
    borderHover: 'hover:border-blue-400',
    glow: 'rgba(59,130,246,0.3)',
    popular: true,
  },
  {
    id: 'mensual',
    plan: 'MENSUAL' as const,
    label: 'Mensual',
    precio: 10000,
    dias: 30,
    icono: Crown,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    border: 'border-purple-500/30',
    borderHover: 'hover:border-purple-400',
    glow: 'rgba(168,85,247,0.3)',
  },
]

function formatPrecio(valor: number): string {
  return valor.toLocaleString('es-CO')
}

function formatFecha(fecha: Date): string {
  return fecha.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function PlanesModal({ onClose, authId, nombreUsuario, onSuscripcionActiva }: PlanesModalProps) {
  const [planSeleccionado, setPlanSeleccionado] = useState<string | null>(null)
  const [abriendo, setAbriendo] = useState(false)
  const [pasoFinal, setPasoFinal] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [fechaFin, setFechaFin] = useState<Date | null>(null)

  // Cerrar con Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const plan = PLANES.find(p => p.id === planSeleccionado)

  // ── Paso 1: abrir Nequi ──────────────────────────────────────────
  const pagarConNequi = () => {
    if (!plan) return
    setAbriendo(true)

    const deepLink = `nequi://send?amount=${plan.precio}&phone=${NEQUI_NUMERO}`
    window.location.href = deepLink

    // Si en 1.8s no hubo navegación (Nequi no está instalado) → abrir web
    const timer = setTimeout(() => {
      window.open('https://www.nequi.com.co', '_blank')
      setAbriendo(false)
      setPasoFinal(true)
    }, 1800)

    // Si el usuario vuelve a esta pestaña → la app de Nequi se abrió
    const onVisible = () => {
      if (document.hidden) {
        clearTimeout(timer)
        setAbriendo(false)
        setPasoFinal(true)
      }
    }
    document.addEventListener('visibilitychange', onVisible, { once: true })
  }

  // ── Paso 2: registrar pago como PENDIENTE en Supabase ───────────
  const confirmarPago = async () => {
    if (!plan || !authId) {
      toast.error('No se pudo identificar tu usuario. Recarga la página.')
      return
    }
    setGuardando(true)

    try {
      // 1. Obtener el UUID interno del usuario
      const { data: usuario, error: errUsuario } = await supabase
        .from('usuarios')
        .select('id')
        .eq('auth_id', authId)
        .single()

      if (errUsuario || !usuario) throw new Error('Usuario no encontrado')

      // 2. Calcular fechas (se calculan ahora, se activarán cuando el admin apruebe)
      const ahora = new Date()
      const fin = new Date(ahora)
      fin.setDate(fin.getDate() + plan.dias)
      setFechaFin(fin)

      // 3. Insertar suscripción en estado PENDIENTE — el admin la aprueba
      const { error: errInsert } = await supabase.from('suscripciones').insert({
        user_id: usuario.id,
        plan: plan.plan,
        precio: plan.precio,
        fecha_inicio: ahora.toISOString(),
        fecha_fin: fin.toISOString(),
        estado: 'PENDIENTE',
        notas: `Pago Nequi reportado por usuario — pendiente verificación`,
      })

      if (errInsert) throw errInsert

      toast.success('✅ Pago registrado. En breve un administrador lo verificará y activará tu plan.')
      onSuscripcionActiva?.()
    } catch (err) {
      console.error(err)
      toast.error('Hubo un error al registrar tu pago. Intenta de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-sm bg-dark-800 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="bg-gradient-to-r from-primary-600/40 to-purple-600/40 px-5 pt-5 pb-4 border-b border-white/10">
          <button onClick={onClose} className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
          <p className="text-white/60 text-xs mb-1">MotoSafe Pro</p>
          <h2 className="text-white font-display font-bold text-xl">Elige tu plan</h2>
          {nombreUsuario && <p className="text-white/50 text-xs mt-0.5">Hola, {nombreUsuario} 👋</p>}
        </div>

        <div className="p-5 space-y-4">

          {/* ── PASO A: selección de plan ── */}
          {!pasoFinal && (
            <>
              {/* Banner primer mes gratis */}
              <div className="flex items-center gap-3 p-3 bg-accent-500/10 border border-accent-500/30 rounded-xl">
                <Gift className="w-5 h-5 text-accent-400 flex-shrink-0" />
                <div>
                  <p className="text-accent-300 font-semibold text-sm">¡Primer mes gratis!</p>
                  <p className="text-white/40 text-xs">Disfruta todas las funciones sin costo el primer mes.</p>
                </div>
              </div>

              {/* Planes */}
              <div className="space-y-2">
                {PLANES.map((p) => {
                  const Icono = p.icono
                  const activo = planSeleccionado === p.id
                  return (
                    <button
                      key={p.id}
                      onClick={() => setPlanSeleccionado(p.id)}
                      className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all text-left
                        ${activo
                          ? `${p.border} ${p.bg} scale-[1.02]`
                          : `border-white/10 bg-white/5 ${p.borderHover}`
                        }`}
                      style={activo ? { boxShadow: `0 0 20px ${p.glow}` } : {}}
                    >
                      <div className={`w-10 h-10 ${p.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                        <Icono className={`w-5 h-5 ${p.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-white font-semibold text-sm">{p.label}</span>
                          {p.popular && (
                            <span className="text-[10px] px-2 py-0.5 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full font-medium">
                              Popular
                            </span>
                          )}
                        </div>
                        <p className="text-white/40 text-xs">{p.dias === 1 ? '1 día' : `${p.dias} días`} de acceso completo</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={`${p.color} font-black text-base`}>${formatPrecio(p.precio)}</p>
                        <p className="text-white/30 text-xs">COP</p>
                      </div>
                      {activo && <CheckCircle className={`w-5 h-5 ${p.color} flex-shrink-0`} />}
                    </button>
                  )
                })}
              </div>

              {/* Botón pagar */}
              <button
                onClick={pagarConNequi}
                disabled={!planSeleccionado || abriendo}
                className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2
                  ${planSeleccionado
                    ? 'bg-[#00C562] hover:bg-[#00b358] text-white active:scale-95 shadow-lg'
                    : 'bg-white/5 text-white/30 cursor-not-allowed'
                  }`}
                style={planSeleccionado ? { boxShadow: '0 0 20px rgba(0,197,98,0.4)' } : {}}
              >
                {abriendo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Abriendo Nequi…
                  </>
                ) : (
                  <>
                    <span className="text-lg">💚</span>
                    Pagar con Nequi
                    {plan && <span className="opacity-70">· ${formatPrecio(plan.precio)}</span>}
                    <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                  </>
                )}
              </button>

              {planSeleccionado && (
                <p className="text-center text-white/30 text-xs">
                  Se abrirá Nequi con el monto precargado al número{' '}
                  <span className="text-white/50 font-mono">{NEQUI_NUMERO}</span>
                </p>
              )}
            </>
          )}

          {/* ── PASO B: confirmar que ya pagó ── */}
          {pasoFinal && (
            <div className="space-y-4">
              <div className="text-center py-2">
                <div className="text-5xl mb-3">💚</div>
                <p className="text-white font-bold text-lg">¿Ya realizaste el pago?</p>
                <p className="text-white/50 text-sm mt-1">
                  Confirma cuando Nequi te muestre la transferencia exitosa.
                </p>
              </div>

              {/* Resumen del pago */}
              <div className="p-3 bg-white/5 rounded-xl space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/40">Número Nequi</span>
                  <span className="text-white font-mono">{NEQUI_NUMERO}</span>
                </div>
                {plan && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-white/40">Monto</span>
                      <span className="text-[#00e070] font-bold">${formatPrecio(plan.precio)} COP</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/40">Plan</span>
                      <span className="text-white">{plan.label} · {plan.dias === 1 ? '1 día' : `${plan.dias} días`}</span>
                    </div>
                  </>
                )}
              </div>

              {/* Botón confirmar */}
              <button
                onClick={confirmarPago}
                disabled={guardando}
                className="w-full py-3.5 rounded-xl font-bold text-sm bg-[#00C562] hover:bg-[#00b358] text-white active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                style={{ boxShadow: '0 0 20px rgba(0,197,98,0.4)' }}
              >
                {guardando ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Registrando tu pago…
                  </>
                ) : (
                  <>✅ Sí, ya pagué — Notificar pago</>
                )}
              </button>

              {/* Confirmación: pago registrado como PENDIENTE */}
              {fechaFin && (
                <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl text-center space-y-2">
                  <p className="text-2xl">⏳</p>
                  <p className="text-yellow-300 font-semibold text-sm">¡Pago registrado!</p>
                  <p className="text-white/50 text-xs">
                    Un administrador verificará tu pago en Nequi y activará tu plan{' '}
                    <span className="text-white font-semibold">{plan?.label}</span> pronto.
                  </p>
                  <p className="text-white/30 text-xs">
                    Recibirás acceso una vez sea aprobado.
                  </p>
                  <button onClick={onClose} className="mt-2 btn-primary py-2 px-6 text-sm w-full">
                    Entendido
                  </button>
                </div>
              )}

              <button
                onClick={() => setPasoFinal(false)}
                className="w-full py-2 text-white/30 text-xs hover:text-white/50 transition-colors"
              >
                ← Volver a elegir plan
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
