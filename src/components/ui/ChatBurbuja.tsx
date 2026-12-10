'use client'
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { MessageCircle, X, Send, Loader2, Mic, Play, Pause, MapPin } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'

interface Mensaje {
  id: string
  canal: string
  autor_id: string
  autor_nombre: string
  autor_tipo: string
  mensaje: string
  audio_url: string | null
  tipo_mensaje: 'texto' | 'audio' | 'ubicacion'
  ubicacion_lat: number | null
  ubicacion_lng: number | null
  created_at: string
}

interface ChatBurbujaProps {
  canal: 'motociclistas' | 'ambulancias'
  autorId: string
  autorNombre: string
  autorTipo: 'motociclista' | 'ambulancia' | 'admin'
  colorBurbuja?: string
  posicion?: 'derecha' | 'izquierda'
}

function formatHora(fecha: string) {
  return new Date(fecha).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
}

// Componente para reproducir audios
function AudioPlayer({ url, esMio, color }: { url: string; esMio: boolean; color: string }) {
  const [playing, setPlaying] = useState(false)
  const [progreso, setProgreso] = useState(0)
  const [duracion, setDuracion] = useState(0)
  const audioRef = useRef<HTMLAudioElement>(null)

  const togglePlay = () => {
    if (!audioRef.current) return
    if (playing) {
      audioRef.current.pause()
    } else {
      audioRef.current.play()
    }
    setPlaying(!playing)
  }

  const formatSeg = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  return (
    <div className="flex items-center gap-2 min-w-[160px]">
      <audio
        ref={audioRef}
        src={url}
        onLoadedMetadata={() => setDuracion(audioRef.current?.duration || 0)}
        onTimeUpdate={() => {
          if (audioRef.current) setProgreso(audioRef.current.currentTime / audioRef.current.duration)
        }}
        onEnded={() => { setPlaying(false); setProgreso(0) }}
      />
      <button onClick={togglePlay}
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${esMio ? 'bg-white/20 hover:bg-white/30' : 'bg-white/10 hover:bg-white/20'}`}>
        {playing ? <Pause className="w-3.5 h-3.5 text-white" /> : <Play className="w-3.5 h-3.5 text-white ml-0.5" />}
      </button>
      <div className="flex-1 space-y-0.5">
        <div className="h-1 bg-white/20 rounded-full overflow-hidden">
          <div className="h-full bg-white/70 rounded-full transition-all" style={{ width: `${progreso * 100}%` }} />
        </div>
        <p className="text-white/60 text-[10px]">{formatSeg(duracion * progreso)} / {formatSeg(duracion)}</p>
      </div>
    </div>
  )
}

export default function ChatBurbuja({
  canal, autorId, autorNombre, autorTipo,
  colorBurbuja = 'bg-primary-500',
  posicion = 'derecha',
}: ChatBurbujaProps) {
  const [abierto, setAbierto] = useState(false)
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [noLeidos, setNoLeidos] = useState(0)

  // Audio
  const [grabando, setGrabando] = useState(false)
  const [segundos, setSegundos] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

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

  useEffect(() => {
    const channel = supabase
      .channel(`chat-${canal}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'mensajes_chat',
        filter: `canal=eq.${canal}`,
      }, (payload) => {
        setMensajes(prev => [...prev, payload.new as Mensaje])
        if (!abierto) setNoLeidos(n => n + 1)
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [canal, abierto])

  useEffect(() => {
    if (abierto) { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); setNoLeidos(0) }
  }, [abierto, mensajes])

  // ── Enviar texto ─────────────────────────────────────────────
  const enviar = async () => {
    if (!texto.trim()) return
    setEnviando(true)
    try {
      const { error } = await supabase.from('mensajes_chat').insert({
        canal, autor_id: autorId, autor_nombre: autorNombre,
        autor_tipo: autorTipo, mensaje: texto.trim(),
        tipo_mensaje: 'texto', audio_url: null,
        ubicacion_lat: null, ubicacion_lng: null,
      })
      if (error) throw error
      setTexto('')
      inputRef.current?.focus()
    } catch { toast.error('Error al enviar mensaje') }
    finally { setEnviando(false) }
  }

  // ── Enviar ubicación ──────────────────────────────────────────
  const enviarUbicacion = () => {
    if (!navigator.geolocation) { toast.error('GPS no disponible'); return }
    setEnviando(true)
    navigator.geolocation.getCurrentPosition(
      async pos => {
        try {
          const { lat, longitude: lng } = { lat: pos.coords.latitude, longitude: pos.coords.longitude }
          const { error } = await supabase.from('mensajes_chat').insert({
            canal, autor_id: autorId, autor_nombre: autorNombre,
            autor_tipo: autorTipo,
            mensaje: `📍 Ubicación compartida`,
            tipo_mensaje: 'ubicacion', audio_url: null,
            ubicacion_lat: lat, ubicacion_lng: lng,
          })
          if (error) throw error
          toast.success('Ubicación enviada')
        } catch { toast.error('Error al enviar ubicación') }
        finally { setEnviando(false) }
      },
      () => { toast.error('No se pudo obtener el GPS'); setEnviando(false) },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  // ── Iniciar grabación ─────────────────────────────────────────
  const iniciarGrabacion = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Detectar formato compatible — Safari/iOS usa mp4, Chrome/Android usa webm
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : ''
      const mr = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream)
      chunksRef.current = []
      mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      mr.start(100)
      mediaRecorderRef.current = mr
      setGrabando(true)
      setSegundos(0)
      timerRef.current = setInterval(() => setSegundos(s => s + 1), 1000)
    } catch {
      toast.error('No se pudo acceder al micrófono')
    }
  }

  // ── Detener y enviar audio ────────────────────────────────────
  const detenerYEnviar = () => {
    if (!mediaRecorderRef.current) return
    mediaRecorderRef.current.onstop = async () => {
      clearInterval(timerRef.current!)
      setGrabando(false)
      setSegundos(0)

      const mimeType = mediaRecorderRef.current?.mimeType || 'audio/webm'
      const extension = mimeType.includes('mp4') ? 'mp4' : 'webm'
      const blob = new Blob(chunksRef.current, { type: mimeType })
      if (blob.size < 500) { toast.error('Audio muy corto'); return }

      setEnviando(true)
      try {
        const nombre = `chat-audio-${Date.now()}.${extension}`
        const { data, error: upErr } = await supabase.storage
          .from('chat-audios')
          .upload(nombre, blob, { contentType: mimeType, upsert: true })

        if (upErr) throw upErr

        const { data: urlData } = supabase.storage.from('chat-audios').getPublicUrl(nombre)
        const audioUrl = urlData.publicUrl

        const { error } = await supabase.from('mensajes_chat').insert({
          canal, autor_id: autorId, autor_nombre: autorNombre,
          autor_tipo: autorTipo, mensaje: '🎤 Mensaje de voz',
          tipo_mensaje: 'audio', audio_url: audioUrl,
          ubicacion_lat: null, ubicacion_lng: null,
        })
        if (error) throw error
        toast.success('Audio enviado')
      } catch (e: any) {
        toast.error('Error al enviar audio: ' + (e?.message || ''))
      } finally { setEnviando(false) }

      mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop())
    }
    mediaRecorderRef.current.stop()
  }

  const cancelarGrabacion = () => {
    clearInterval(timerRef.current!)
    mediaRecorderRef.current?.stop()
    mediaRecorderRef.current?.stream.getTracks().forEach(t => t.stop())
    setGrabando(false)
    setSegundos(0)
    chunksRef.current = []
  }

  const posClase = posicion === 'derecha' ? 'fixed bottom-6 right-6 z-50' : 'fixed bottom-6 left-6 z-50'
  const chatClase = posicion === 'derecha' ? 'absolute bottom-16 right-0' : 'absolute bottom-16 left-0'
  const emojiCanal = canal === 'motociclistas' ? '🏍️' : '🚑'
  const labelCanal = canal === 'motociclistas' ? 'Chat Motociclistas' : 'Chat Ambulancias'
  const formatSeg = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  return (
    <div className={posClase}>
      {abierto && (
        <div className={`${chatClase} w-80 bg-dark-800 border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden`}
          style={{ height: 440 }}>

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
                    {!esMio && <p className="text-white/40 text-[10px] mb-0.5 ml-1">{msg.autor_nombre}</p>}
                    <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${
                      esMio
                        ? `${colorBurbuja} text-white rounded-br-sm`
                        : 'bg-dark-700 text-white/90 rounded-bl-sm border border-white/5'
                    }`}>
                      {msg.tipo_mensaje === 'audio' && msg.audio_url
                        ? <AudioPlayer url={msg.audio_url} esMio={esMio} color={colorBurbuja} />
                        : msg.tipo_mensaje === 'ubicacion' && msg.ubicacion_lat && msg.ubicacion_lng
                        ? (
                          <a href={`https://www.google.com/maps?q=${msg.ubicacion_lat},${msg.ubicacion_lng}`}
                            target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                            <div className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
                              <MapPin className="w-4 h-4 text-white" />
                            </div>
                            <div>
                              <p className="text-white font-semibold text-xs">📍 Ubicación</p>
                              <p className="text-white/70 text-[10px]">Toca para abrir en Maps →</p>
                            </div>
                          </a>
                        )
                        : msg.mensaje
                      }
                    </div>
                    <p className="text-white/20 text-[10px] mt-0.5 mx-1">{formatHora(msg.created_at)}</p>
                  </div>
                )
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-white/10 flex-shrink-0">
            {grabando ? (
              /* Modo grabación */
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 bg-dark-700 border border-red-500/40 rounded-xl px-3 py-2">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                  <span className="text-white text-sm font-mono">{formatSeg(segundos)}</span>
                  <span className="text-white/40 text-xs">Grabando...</span>
                </div>
                <button onClick={cancelarGrabacion}
                  className="p-2 rounded-xl bg-white/5 text-white/40 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
                <button onClick={detenerYEnviar} disabled={enviando}
                  className={`p-2 rounded-xl ${colorBurbuja} text-white`}>
                  {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            ) : (
              /* Modo normal */
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  value={texto}
                  onChange={e => setTexto(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && enviar()}
                  placeholder="Escribe un mensaje..."
                  maxLength={300}
                  className="flex-1 bg-dark-700 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder:text-white/30 outline-none focus:border-white/30"
                />
                {/* Botón ubicación */}
                <button onClick={enviarUbicacion} disabled={enviando}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/50 hover:text-green-400 transition-colors"
                  title="Enviar mi ubicación">
                  <MapPin className="w-4 h-4" />
                </button>
                {/* Botón micro */}
                <button onClick={iniciarGrabacion}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/50 hover:text-white transition-colors"
                  title="Grabar audio">
                  <Mic className="w-4 h-4" />
                </button>
                {/* Botón enviar */}
                <button onClick={enviar} disabled={!texto.trim() || enviando}
                  className={`p-2 rounded-xl transition-colors ${
                    texto.trim() ? `${colorBurbuja} text-white` : 'bg-white/5 text-white/20'
                  }`}>
                  {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Burbuja */}
      <button onClick={() => setAbierto(!abierto)}
        className={`w-14 h-14 ${colorBurbuja} rounded-full flex items-center justify-center shadow-2xl transition-all active:scale-95 relative`}>
        {abierto ? <X className="w-6 h-6 text-white" /> : <MessageCircle className="w-6 h-6 text-white" />}
        {noLeidos > 0 && !abierto && (
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
            <span className="text-white text-[10px] font-black">{noLeidos > 9 ? '9+' : noLeidos}</span>
          </div>
        )}
      </button>
    </div>
  )
}
