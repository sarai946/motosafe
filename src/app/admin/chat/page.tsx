'use client'
import React, { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Trash2, RefreshCw, MessageCircle, Shield } from 'lucide-react'
import AdminLayout from '@/components/layout/AdminLayout'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import Link from 'next/link'

interface Mensaje {
  id: string
  canal: string
  autor_id: string
  autor_nombre: string
  autor_tipo: string
  mensaje: string
  eliminado: boolean
  created_at: string
}

function formatFecha(f: string) {
  return new Date(f).toLocaleString('es-CO', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  })
}

const CANAL_STYLE: Record<string, string> = {
  motociclistas: 'bg-primary-500/20 text-primary-300 border-primary-500/30',
  ambulancias:   'bg-red-500/20 text-red-300 border-red-500/30',
}

export default function AdminChatPage() {
  const { esAdmin, cargando: authCargando } = useAuth()
  const router = useRouter()
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [cargando, setCargando] = useState(true)
  const [canal, setCanal] = useState<'todos' | 'motociclistas' | 'ambulancias'>('todos')
  const [eliminando, setEliminando] = useState<string | null>(null)

  useEffect(() => {
    if (!authCargando && !esAdmin) router.push('/dashboard')
  }, [esAdmin, authCargando, router])

  const cargar = useCallback(async () => {
    setCargando(true)
    let query = supabase
      .from('mensajes_chat')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)

    if (canal !== 'todos') query = query.eq('canal', canal)

    const { data, error } = await query
    if (error) toast.error('Error cargando mensajes')
    setMensajes((data as Mensaje[]) || [])
    setCargando(false)
  }, [canal])

  useEffect(() => { if (esAdmin) cargar() }, [esAdmin, cargar])

  // Realtime
  useEffect(() => {
    const channel = supabase
      .channel('admin-chat-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensajes_chat' }, (payload) => {
        setMensajes(prev => [payload.new as Mensaje, ...prev])
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [])

  const eliminar = async (id: string) => {
    setEliminando(id)
    const { error } = await supabase
      .from('mensajes_chat')
      .update({ eliminado: true })
      .eq('id', id)
    if (error) { toast.error('Error al eliminar'); setEliminando(null); return }
    setMensajes(prev => prev.filter(m => m.id !== id))
    toast.success('Mensaje eliminado')
    setEliminando(null)
  }

  if (authCargando || !esAdmin) return null

  const totalMoto = mensajes.filter(m => m.canal === 'motociclistas').length
  const totalAmb  = mensajes.filter(m => m.canal === 'ambulancias').length

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-4xl space-y-5">

        {/* Header */}
        <div className="flex items-center gap-3">
          <Link href="/admin" className="p-2 text-white/40 hover:text-white transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-white font-display font-bold text-2xl">Control de chat</h1>
            <p className="text-white/40 text-sm">Monitorea y modera los mensajes</p>
          </div>
          <button onClick={cargar} className="p-2 text-white/40 hover:text-white">
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="card border border-primary-500/20 bg-primary-500/5 text-center py-3">
            <p className="text-primary-300 font-bold text-2xl">{totalMoto}</p>
            <p className="text-white/40 text-xs mt-0.5">🏍️ Chat motociclistas</p>
          </div>
          <div className="card border border-red-500/20 bg-red-500/5 text-center py-3">
            <p className="text-red-300 font-bold text-2xl">{totalAmb}</p>
            <p className="text-white/40 text-xs mt-0.5">🚑 Chat ambulancias</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex gap-2">
          {(['todos', 'motociclistas', 'ambulancias'] as const).map(c => (
            <button key={c} onClick={() => setCanal(c)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                canal === c ? 'bg-primary-500 text-white' : 'bg-white/5 text-white/50 hover:text-white'
              }`}>
              {c === 'todos' ? '📋 Todos' : c === 'motociclistas' ? '🏍️ Motociclistas' : '🚑 Ambulancias'}
            </button>
          ))}
        </div>

        {/* Mensajes */}
        {cargando ? (
          <div className="space-y-2">{[1,2,3,4,5].map(i => <div key={i} className="skeleton h-16 rounded-xl" />)}</div>
        ) : mensajes.length === 0 ? (
          <div className="text-center py-12 text-white/30">
            <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No hay mensajes</p>
          </div>
        ) : (
          <div className="space-y-2">
            {mensajes.map(msg => (
              <div key={msg.id} className="card border border-white/10 flex items-start gap-3 p-3">
                {/* Avatar */}
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm ${
                  msg.canal === 'motociclistas' ? 'bg-primary-500/20 text-primary-300' : 'bg-red-500/20 text-red-300'
                }`}>
                  {msg.autor_nombre.charAt(0).toUpperCase()}
                </div>

                {/* Contenido */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-white font-medium text-sm">{msg.autor_nombre}</p>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${CANAL_STYLE[msg.canal]}`}>
                      {msg.canal === 'motociclistas' ? '🏍️' : '🚑'} {msg.canal}
                    </span>
                    <span className="text-white/20 text-[10px]">{formatFecha(msg.created_at)}</span>
                  </div>
                  <p className="text-white/70 text-sm mt-0.5">{msg.mensaje}</p>
                </div>

                {/* Eliminar */}
                <button
                  onClick={() => eliminar(msg.id)}
                  disabled={eliminando === msg.id}
                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
