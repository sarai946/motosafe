'use client'
import React, { useState, useEffect } from 'react'
import { X, Zap, Calendar, Crown, Gift, ExternalLink, CheckCircle } from 'lucide-react'

interface PlanesModalProps {
  onClose: () => void
  nombreUsuario?: string
}

const NEQUI_NUMERO = '3017026198'

const PLANES = [
  {
    id: 'diario',
    label: 'Diario',
    precio: 2000,
    duracion: '1 día',
    icono: Zap,
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/10',
    border: 'border-yellow-500/30',
    borderHover: 'hover:border-yellow-400',
    glow: 'rgba(234,179,8,0.3)',
  },
  {
    id: 'semanal',
    label: 'Semanal',
    precio: 5000,
    duracion: '7 días',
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
    label: 'Mensual',
    precio: 10000,
    duracion: '30 días',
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

export default function PlanesModal({ onClose, nombreUsuario }: PlanesModalProps) {
  const [planSeleccionado, setPlanSeleccionado] = useState<string | null>(null)
  const [pagando, setPagando] = useState(false)
  const [pasoFinal, setPasoFinal] = useState(false)

  // Cerrar con Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const plan = PLANES.find(p => p.id === planSeleccionado)

  const pagarConNequi = () => {
    if (!plan) return
    setPagando(true)

    // Deep link Nequi: abre la app con monto y número precargados
    const deepLink = `nequi://send?amount=${plan.precio}&phone=${NEQUI_NUMERO}`
    // Fallback web si la app no está instalada
    const webFallback = `https://www.nequi.com.co`

    // Intentar abrir la app nativa
    window.location.href = deepLink

    // Si en 1.8s no hubo navegación, abrir web de Nequi como fallback
    const timer = setTimeout(() => {
      window.open(webFallback, '_blank')
      setPagando(false)
      setPasoFinal(true)
    }, 1800)

    // Si el usuario vuelve a la tab, cancelar el timer y mostrar confirmación
    const visibilityHandler = () => {
      if (document.hidden) {
        clearTimeout(timer)
        setPagando(false)
        setPasoFinal(true)
      }
    }
    document.addEventListener('visibilitychange', visibilityHandler, { once: true })
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-sm bg-dark-800 border border-white/10 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-600/40 to-purple-600/40 px-5 pt-5 pb-4 border-b border-white/10">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <p className="text-white/60 text-xs mb-1">MotoSafe Pro</p>
          <h2 className="text-white font-display font-bold text-xl">Elige tu plan</h2>
          {nombreUsuario && (
            <p className="text-white/50 text-xs mt-0.5">Hola, {nombreUsuario} 👋</p>
          )}
        </div>

        <div className="p-5 space-y-4">
          {!pasoFinal ? (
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
                        <p className="text-white/40 text-xs">{p.duracion} de acceso completo</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={`${p.color} font-black text-base`}>
                          ${formatPrecio(p.precio)}
                        </p>
                        <p className="text-white/30 text-xs">COP</p>
                      </div>
                      {activo && (
                        <CheckCircle className={`w-5 h-5 ${p.color} flex-shrink-0`} />
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Botón pagar */}
              <button
                onClick={pagarConNequi}
                disabled={!planSeleccionado || pagando}
                className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2
                  ${planSeleccionado
                    ? 'bg-[#00C562] hover:bg-[#00b358] text-white active:scale-95 shadow-lg'
                    : 'bg-white/5 text-white/30 cursor-not-allowed'
                  }`}
                style={planSeleccionado ? { boxShadow: '0 0 20px rgba(0,197,98,0.4)' } : {}}
              >
                {pagando ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Abriendo Nequi…
                  </span>
                ) : (
                  <>
                    <span className="text-lg">💚</span>
                    Pagar con Nequi
                    {plan && <span className="opacity-70">· ${formatPrecio(plan.precio)}</span>}
                    <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                  </>
                )}
              </button>

              {/* Info Nequi */}
              {planSeleccionado && (
                <p className="text-center text-white/30 text-xs">
                  Se abrirá Nequi con el monto precargado al número{' '}
                  <span className="text-white/50 font-mono">{NEQUI_NUMERO}</span>
                </p>
              )}
            </>
          ) : (
            /* ── Paso confirmación post-pago ── */
            <div className="text-center py-4 space-y-4">
              <div className="text-5xl">✅</div>
              <div>
                <p className="text-white font-bold text-lg">¡Pago enviado!</p>
                <p className="text-white/50 text-sm mt-1">
                  Completa la transferencia en Nequi y tu plan se activará automáticamente.
                </p>
              </div>
              <div className="p-3 bg-white/5 rounded-xl text-left space-y-1 text-xs text-white/50">
                <p>📱 Número: <span className="text-white font-mono">{NEQUI_NUMERO}</span></p>
                {plan && <p>💰 Monto: <span className="text-white">${formatPrecio(plan.precio)} COP</span></p>}
                {plan && <p>📅 Plan: <span className="text-white">{plan.label} ({plan.duracion})</span></p>}
              </div>
              <p className="text-white/30 text-xs">
                Si tienes problemas, escríbenos con el comprobante de pago.
              </p>
              <button onClick={onClose} className="btn-primary w-full py-3 text-sm">
                Listo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
