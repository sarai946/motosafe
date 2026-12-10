'use client'
import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Shield, Users, CreditCard, AlertTriangle, Map,
  FileText, LogOut, Menu, X, ChevronRight,
  Ambulance, Settings, Zap, QrCode, MessageCircle
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { cerrarSesion } from '@/lib/auth'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

const adminNav = [
  { href: '/admin',              label: 'Panel principal',     icono: Shield,       exact: true },
  { href: '/admin/usuarios',     label: 'Usuarios',            icono: Users },
  { href: '/admin/suscripciones',label: 'Suscripciones',       icono: CreditCard },
  { href: '/admin/qr',           label: 'QR de registro',      icono: QrCode },
  { href: '/admin/ambulancias',  label: 'Ambulancias',         icono: Ambulance },
  { href: '/admin/alertas',      label: 'Alertas viales',      icono: AlertTriangle },
  { href: '/admin/establecimientos', label: 'Establecimientos', icono: Map },
  { href: '/admin/reportes',     label: 'Reportes',            icono: FileText },
  { href: '/admin/sos',          label: 'Burbuja SOS',         icono: Zap },
  { href: '/admin/chat',         label: 'Control de chat',     icono: MessageCircle },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarAbierto, setSidebarAbierto] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const { user, rol } = useAuth()

  const handleCerrarSesion = async () => {
    await cerrarSesion()
    toast.success('Sesión cerrada')
    router.push('/')
  }

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href
    return pathname === href || pathname.startsWith(href + '/')
  }

  const Sidebar = () => (
    <aside className="flex flex-col h-full w-64 bg-gray-950 border-r border-white/5">
      {/* Logo */}
      <div className="px-5 py-4 border-b border-white/5 flex items-center gap-3">
        <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center shadow-lg">
          <Shield className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="text-white font-bold text-sm leading-none">MotoSafe</p>
          <p className="text-primary-400 text-[10px] uppercase tracking-widest mt-0.5">Admin</p>
        </div>
      </div>

      {/* Usuario */}
      <div className="px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-3 p-2 bg-white/5 rounded-xl">
          <div className="w-8 h-8 bg-primary-500/30 rounded-lg flex items-center justify-center font-bold text-primary-300 text-sm flex-shrink-0">
            {user?.displayName?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'A'}
          </div>
          <div className="min-w-0">
            <p className="text-white text-xs font-medium truncate">{user?.email}</p>
            <span className="text-[10px] px-1.5 py-0.5 bg-purple-500/20 text-purple-300 rounded-full capitalize">{rol}</span>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {adminNav.map(item => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setSidebarAbierto(false)}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
              isActive(item.href, item.exact)
                ? 'bg-primary-500/20 text-white border border-primary-500/20'
                : 'text-white/40 hover:text-white hover:bg-white/5'
            )}
          >
            <item.icono className={cn('w-4 h-4 flex-shrink-0', isActive(item.href, item.exact) ? 'text-primary-400' : '')} />
            <span>{item.label}</span>
            {isActive(item.href, item.exact) && <ChevronRight className="w-3 h-3 ml-auto text-primary-400" />}
          </Link>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-white/5 space-y-1">
        <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2 rounded-xl text-white/30 hover:text-white/60 hover:bg-white/5 text-xs transition-colors">
          ← Volver al dashboard
        </Link>
        <button
          onClick={handleCerrarSesion}
          className="flex items-center gap-3 w-full px-3 py-2 rounded-xl text-red-500/60 hover:text-red-400 hover:bg-red-500/10 text-sm transition-colors"
        >
          <LogOut className="w-4 h-4" /> Cerrar sesión
        </button>
      </div>
    </aside>
  )

  return (
    <div className="flex h-screen bg-gray-900 overflow-hidden">
      {/* Sidebar desktop */}
      <div className="hidden md:flex shrink-0">
        <Sidebar />
      </div>

      {/* Sidebar móvil */}
      {sidebarAbierto && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setSidebarAbierto(false)} />
          <div className="relative w-64 h-full">
            <Sidebar />
          </div>
        </div>
      )}

      {/* Contenido */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar móvil */}
        <div className="md:hidden flex items-center gap-3 px-4 py-3 bg-gray-950 border-b border-white/5">
          <button onClick={() => setSidebarAbierto(true)} className="p-2 text-white/60 hover:text-white">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary-400" />
            <span className="text-white font-semibold text-sm">Admin</span>
          </div>
        </div>

        <main className="flex-1 overflow-y-auto bg-gray-900">
          {children}
        </main>
      </div>
    </div>
  )
}
