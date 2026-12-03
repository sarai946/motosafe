'use client'
import React, { useState } from 'react'
import { Lock, Zap } from 'lucide-react'
import PlanesModal from './PlanesModal'
import { useAuth } from '@/context/AuthContext'
import { useSuscripcion } from '@/hooks/useSuscripcion'

interface PagoRequeridoProps {
  children: React.ReactNode
}

/**
 * Envuelve cualquier página del dashboard.
 * Si el usuario tiene acceso → muestra el contenido normalmente.
 * Si no tiene acceso → muestra un overlay de bloqueo encima del contenido difuminado.
 */
export default function PagoRequerido({ children }: PagoRequeridoProps) {
  const { user } = useAuth()
  const { estadoAcceso, recargar } = useSuscripcion()
  const [mostrarPlanes, setMostrarPlanes] = useState(false)

  // Mientras carga, mostrar el contenido normal (evita flash de bloqueo)
  if (estadoAcceso === 'cargando') {
    return <>{children}</>
  }

  // Tiene acceso: mostrar todo normal
  if (estadoAcceso === 'activo') {
    return <>{children}</>
  }

  // Sin acceso: mostrar contenido difuminado + overlay de bloqueo
  return (
    <>
      {mostrarPlanes && (
        <PlanesModal
          onClose={() => setMostrarPlanes(false)}
          authId={user?.uid}
          onSuscripcionActiva={() => { recargar(); setMostrarPlanes(false) }}
        />
      )}

      {/* Contenido difuminado de fondo */}
      <div className="relative">
        <div className="pointer-events-none select-none blur-sm opacity-30 overflow-hidden max-h-screen">
          {children}
        </div>

        {/* Overlay de bloqueo centrado */}
        <div className="absolute inset-0 flex items-start justify-center pt-24 px-4 z-10">
          <div className="w-full max-w-sm bg-dark-800 border border-primary-500/30 rounded-2xl shadow-2xl p-6 text-center space-y-4"
            style={{ boxShadow: '0 0 40px rgba(99,102,241,0.2)' }}
          >
            <div className="w-16 h-16 bg-primary-500/20 rounded-2xl flex items-center justify-center mx-auto">
              <Lock className="w-8 h-8 text-primary-400" />
            </div>

            <div>
              <h2 className="text-white font-display font-bold text-xl">Tu mes gratis terminó</h2>
              <p className="text-white/50 text-sm mt-2">
                Para seguir usando MotoSafe elige un plan. El botón de <strong className="text-white">Ambulancia</strong> siempre está disponible sin costo.
              </p>
            </div>

            <div className="space-y-2 text-left text-sm">
              {[
                { label: 'Diario',   precio: '$2.000',  dias: '1 día',   color: 'text-yellow-400' },
                { label: 'Semanal',  precio: '$5.000',  dias: '7 días',  color: 'text-blue-400',   popular: true },
                { label: 'Mensual',  precio: '$10.000', dias: '30 días', color: 'text-purple-400' },
              ].map(p => (
                <div key={p.label} className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-xl">
                  <div className="flex items-center gap-2">
                    <Zap className={`w-3.5 h-3.5 ${p.color}`} />
                    <span className="text-white font-medium">{p.label}</span>
                    {p.popular && (
                      <span className="text-[10px] px-1.5 py-0.5 bg-blue-500/20 text-blue-300 rounded-full">Popular</span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className={`font-bold ${p.color}`}>{p.precio}</span>
                    <span className="text-white/30 text-xs"> / {p.dias}</span>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setMostrarPlanes(true)}
              className="w-full py-3.5 rounded-xl font-bold text-sm bg-[#00C562] hover:bg-[#00b358] text-white active:scale-95 transition-all"
              style={{ boxShadow: '0 0 20px rgba(0,197,98,0.4)' }}
            >
              💚 Pagar con Nequi — elige tu plan
            </button>

            <p className="text-white/20 text-xs">
              🚑 El botón SOS Ambulancia siempre disponible sin costo
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
