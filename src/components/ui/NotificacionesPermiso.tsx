'use client'
import React, { useEffect, useState } from 'react'
import { Bell, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

export default function NotificacionesPermiso() {
  const { user } = useAuth()
  const [mostrar, setMostrar] = useState(false)
  const [suscribiendo, setSuscribiendo] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return
    if (Notification.permission === 'default') {
      // Mostrar banner después de 3 segundos
      const t = setTimeout(() => setMostrar(true), 3000)
      return () => clearTimeout(t)
    }
  }, [])

  const suscribir = async () => {
    setSuscribiendo(true)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') { setMostrar(false); return }

      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      })

      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON(), userId: user?.uid }),
      })

      setMostrar(false)
    } catch { /* silencioso */ }
    finally { setSuscribiendo(false) }
  }

  if (!mostrar) return null

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 max-w-sm mx-auto">
      <div className="bg-dark-800 border border-primary-500/30 rounded-2xl p-4 shadow-2xl flex items-start gap-3">
        <div className="w-10 h-10 bg-primary-500/20 rounded-xl flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5 text-primary-400" />
        </div>
        <div className="flex-1">
          <p className="text-white font-semibold text-sm">Alertas en tiempo real</p>
          <p className="text-white/50 text-xs mt-0.5">Recibe notificaciones de retenes y accidentes cercanos aunque tengas la app cerrada.</p>
          <div className="flex gap-2 mt-3">
            <button onClick={() => setMostrar(false)}
              className="flex-1 py-2 text-white/40 text-xs border border-white/10 rounded-xl">
              Ahora no
            </button>
            <button onClick={suscribir} disabled={suscribiendo}
              className="flex-1 py-2 bg-primary-500 hover:bg-primary-400 text-white text-xs font-bold rounded-xl transition-colors">
              {suscribiendo ? 'Activando...' : '🔔 Activar'}
            </button>
          </div>
        </div>
        <button onClick={() => setMostrar(false)} className="text-white/30 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
