'use client'
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { MessageCircle, X, Send, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'

interface Mensaje {
  id: string
  canal: string
  autor_id: string
  autor_nombre: string
  autor_tipo: string
  mensaje: string
  created_at: string
}

interface ChatBurbujaProps {
  canal: 'motociclistas' | 'ambulancias'
  autorId: string
  autorNombre: string
  autorTipo: 'motociclista' | 'ambulancia' | 'admin'
  colorBurbuja?: string   // clase tailwind, ej: 'bg-primary-500' o 'bg-red-600'
  posicion?: 'derecha' | 'izquierda'
}

function formatHora(fecha: string) {
  return new Date(fecha).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
}

export default function ChatBurbuja({
  canal,
  autorId,
  autorNombre,
  autorTipo,
  colorBurbuja = 'bg-primary-500',
  posicion = 'derecha',
}: ChatBurbujaProps) {
  const [abierto, setAbierto] = useState(false)
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [noLeidos, setNoLeidos] = useState(0)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Cargar mensajes recientes
  const cargar = useCallback(async () => {
    const { data } = await supabase
      .from('mensajes_chat')
      .select('*')
      .eq('canal', canal)
      .eq('eliminado', false)
      .order('created_at', { ascending: true })
      .limit(50)
    setMensajes((data as Mensaje[]) || [])
  }, [canal])

  useEffect(() => { cargar() }, [cargar])

  // Realtime — mensajes nuevos
  useEffect(() => {
    const channel = supabase
      .channel(`chat-${canal}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'mensajes_chat',
        filter: `canal=eq.${canal}`,
      }, (payload) => {
        const nuevo = payload.new as Mensaje
        setMensajes(prev => [...prev, nuevo])
        if (!abierto) setNoLeidos(n => n + 1)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [canal, abierto])

  // Scroll al último mensaje
  useEffect(() => {
    if (abierto) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      setNoLeidos(0)
    }
  }, [abierto, mensajes])

  const enviar = async () => {
    if (!texto.trim()) return
    setEnviando(true)
    try {
      const { error } = await supabase.from('mensajes_chat').insert({
        canal,
        autor_id:     autorId,
        autor_nombre: autorNombre,
        autor_tipo:   autorTipo,
        mensaje:      texto.trim(),
      })
      if (error) throw error
      setTexto('')
      inputRef.current?.focus()
    } catch {
      toast.error('Error al enviar mensaje')
    } finally {
      setEnviando(false)
    }
  }

  const posClase = posicion === 'derecha'
    ? 'fixed bottom-6 right-6 z-50'
    : 'fixed bottom-6 left-6 z-50'

  const chatClase = posicion === 'derecha'
    ? 'absolute bottom-16 right-0'
    : 'absolute bottom-16 left-0'

  const emojiCanal = canal === 'motociclistas' ? '🏍️' : '🚑'
  const labelCanal = canal === 'motociclistas' ? 'Chat Motociclistas' : 'Chat Ambulancias'

  return (
    <div className={posClase}>
      {/* Ventana de chat */}
      {abierto && (
        <div className={`${chatClase} w-80 bg-dark-800 border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden`}
          style={{ height: 420 }}>

          {/* Header */}
          <div className={`${colorBurbuja} px-4 py-3 flex items-center justify-between flex-shrink-0`}>
            <div className="flex items-center gap-2">
              <span className="text-lg">{emojiCanal}</span>
              <div>
                <p className="text-white font-bold text-sm">{labelCanal}</p>
                <p className="text-white/60 text-[10px]">{mensajes.length} mensajes</p>
              </div>
            </div>
            <button onClick={() => setAbierto(false)} className="text-white/60 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mensajes */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {mensajes.length === 0 ? (
              <div className="text-center py-8 text-white/30">
                <span className="text-3xl block mb-2">{emojiCanal}</span>
                <p className="text-xs">Sé el primero en escribir</p>
              </div>
            ) : (
              mensajes.map(msg => {
                const esMio = msg.autor_id === autorId
                return (
                  <div key={msg.id} className={`flex flex-col ${esMio ? 'items-end' : 'items-start'}`}>
                    {!esMio && (
                      <p className="text-white/40 text-[10px] mb-0.5 ml-1">{msg.autor_nombre}</p>
                    )}
                    <div className={`max-w-[75%] px-3 py-2 rounded-2xl text-sm ${
                      esMio
                        ? `${colorBurbuja} text-white rounded-br-sm`
                        : 'bg-dark-700 text-white/90 rounded-bl-sm border border-white/5'
                    }`}>
                      {msg.mensaje}
                    </div>
                    <p className="text-white/20 text-[10px] mt-0.5 mx-1">{formatHora(msg.created_at)}</p>
                  </div>
                )
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-white/10 flex gap-2 flex-shrink-0">
            <input
              ref={inputRef}
              value={texto}
              onChange={e => setTexto(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && enviar()}
              placeholder="Escribe un mensaje..."
              maxLength={300}
              className="flex-1 bg-dark-700 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder:text-white/30 outline-none focus:border-white/30"
            />
            <button
              onClick={enviar}
              disabled={!texto.trim() || enviando}
              className={`p-2 rounded-xl transition-colors ${
                texto.trim() ? `${colorBurbuja} text-white` : 'bg-white/5 text-white/20'
              }`}
            >
              {enviando
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Botón burbuja */}
      <button
        onClick={() => setAbierto(!abierto)}
        className={`w-14 h-14 ${colorBurbuja} rounded-full flex items-center justify-center shadow-2xl transition-all active:scale-95 relative`}
        style={{ boxShadow: `0 0 20px rgba(0,0,0,0.4)` }}
      >
        {abierto
          ? <X className="w-6 h-6 text-white" />
          : <MessageCircle className="w-6 h-6 text-white" />
        }
        {/* Badge no leídos */}
        {noLeidos > 0 && !abierto && (
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
            <span className="text-white text-[10px] font-black">{noLeidos > 9 ? '9+' : noLeidos}</span>
          </div>
        )}
      </button>
    </div>
  )
}
