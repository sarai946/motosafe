'use client'
import React, { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Plus, Download, RefreshCw, QrCode, Copy, CheckCircle, XCircle, Trash2 } from 'lucide-react'
import AdminLayout from '@/components/layout/AdminLayout'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import Link from 'next/link'

interface Serial {
  id: string
  serial: string
  estado: 'DISPONIBLE' | 'USADO' | 'DESACTIVADO'
  lote: string | null
  notas: string | null
  usado_at: string | null
  created_at: string
  usuarios?: { nombre_completo: string; email: string } | null
}

const BASE_URL = typeof window !== 'undefined' ? window.location.origin : 'https://motosafe.vercel.app'

function generarSerial(lote: string, indice: number): string {
  const año = new Date().getFullYear()
  const num = String(indice).padStart(3, '0')
  const loteSlug = lote ? lote.toUpperCase().replace(/\s+/g, '-').slice(0, 6) : 'GEN'
  return `MSF-${año}-${loteSlug}-${num}`
}

function formatFecha(f: string) {
  return new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

const ESTADO_STYLE: Record<string, string> = {
  DISPONIBLE:  'bg-accent-500/20 text-accent-300',
  USADO:       'bg-blue-500/20 text-blue-300',
  DESACTIVADO: 'bg-red-500/20 text-red-300',
}

export default function AdminQRPage() {
  const { esAdmin, cargando: authCargando, user } = useAuth()
  const router = useRouter()
  const [seriales, setSeriales] = useState<Serial[]>([])
  const [cargando, setCargando] = useState(true)
  const [generando, setGenerando] = useState(false)
  const [cantidad, setCantidad] = useState(1)
  const [lote, setLote] = useState('')
  const [notas, setNotas] = useState('')
  const [descargando, setDescargando] = useState<string | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)

  useEffect(() => {
    if (!authCargando && !esAdmin) router.push('/dashboard')
  }, [esAdmin, authCargando, router])

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('qr_seriales')
      .select('*, usuarios(nombre_completo, email)')
      .order('created_at', { ascending: false })
    if (error) toast.error('Error cargando seriales')
    setSeriales((data as Serial[]) || [])
    setCargando(false)
  }, [])

  useEffect(() => { if (esAdmin) cargar() }, [esAdmin, cargar])

  // ── Generar N seriales ───────────────────────────────────────
  const generarSeriales = async () => {
    if (cantidad < 1 || cantidad > 100) { toast.error('Máximo 100 por lote'); return }
    setGenerando(true)
    try {
      // Calcular índice de inicio según cuántos ya hay del mismo lote
      const { count } = await supabase
        .from('qr_seriales')
        .select('*', { count: 'exact', head: true })
        .eq('lote', lote || 'GEN')

      const inicio = (count || 0) + 1
      const nuevos = Array.from({ length: cantidad }, (_, i) => ({
        serial: generarSerial(lote || 'GEN', inicio + i),
        lote:   lote || 'GEN',
        notas:  notas || null,
        creado_por: user?.uid || null,
        estado: 'DISPONIBLE' as const,
      }))

      const { error } = await supabase.from('qr_seriales').insert(nuevos)
      if (error) throw error
      toast.success(`✅ ${cantidad} QR${cantidad > 1 ? 's' : ''} generado${cantidad > 1 ? 's' : ''}`)
      setLote(''); setNotas(''); setCantidad(1)
      cargar()
    } catch (err: any) {
      toast.error('Error al generar: ' + (err.message || ''))
    } finally {
      setGenerando(false)
    }
  }

  // ── Descargar QR como PNG ────────────────────────────────────
  const descargarQR = async (serial: string) => {
    setDescargando(serial)
    try {
      const url = `${BASE_URL}/registro?ref=${serial}`
      const QRCode = (await import('qrcode')).default
      const dataUrl = await QRCode.toDataURL(url, {
        width: 512,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' },
        errorCorrectionLevel: 'H',
      })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `motosafe-qr-${serial}.png`
      a.click()
    } catch {
      toast.error('Error al generar QR')
    } finally {
      setDescargando(null)
    }
  }

  // ── Descargar todos los disponibles en ZIP (uno por uno) ─────
  const descargarTodos = async () => {
    const disponibles = seriales.filter(s => s.estado === 'DISPONIBLE')
    if (!disponibles.length) { toast.error('No hay QRs disponibles'); return }
    toast.loading(`Descargando ${disponibles.length} QRs…`, { id: 'dl' })
    for (const s of disponibles) {
      await descargarQR(s.serial)
      await new Promise(r => setTimeout(r, 300))
    }
    toast.success('¡Todos descargados!', { id: 'dl' })
  }

  // ── Copiar link ──────────────────────────────────────────────
  const copiarLink = (serial: string) => {
    navigator.clipboard.writeText(`${BASE_URL}/registro?ref=${serial}`)
    setCopiado(serial)
    toast.success('Link copiado')
    setTimeout(() => setCopiado(null), 2000)
  }

  // ── Desactivar serial ────────────────────────────────────────
  const desactivar = async (id: string) => {
    if (!confirm('¿Desactivar este serial? Ya no podrá usarse para registrarse.')) return
    const { error } = await supabase.from('qr_seriales').update({ estado: 'DESACTIVADO' }).eq('id', id)
    if (error) { toast.error('Error'); return }
    toast.success('Serial desactivado')
    cargar()
  }

  const eliminar = async (id: string) => {
    if (!confirm('¿Eliminar permanentemente este serial?')) return
    const { error } = await supabase.from('qr_seriales').delete().eq('id', id)
    if (error) { toast.error('Error'); return }
    toast.success('Eliminado')
    cargar()
  }

  if (authCargando || !esAdmin) return null

  const disponibles   = seriales.filter(s => s.estado === 'DISPONIBLE').length
  const usados        = seriales.filter(s => s.estado === 'USADO').length
  const desactivados  = seriales.filter(s => s.estado === 'DESACTIVADO').length

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-4xl space-y-6">

        {/* Header */}
        <div className="flex items-center gap-3">
          <Link href="/admin" className="p-2 text-white/40 hover:text-white transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-white font-display font-bold text-2xl">QR de registro</h1>
            <p className="text-white/40 text-sm">Genera códigos únicos para nuevos motociclistas</p>
          </div>
          <button onClick={cargar} className="p-2 text-white/40 hover:text-white">
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Stats rápidas */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Disponibles', value: disponibles,  color: 'text-accent-300' },
            { label: 'Usados',      value: usados,       color: 'text-blue-300' },
            { label: 'Desactivados',value: desactivados, color: 'text-red-300' },
          ].map(s => (
            <div key={s.label} className="card border border-white/10 text-center py-3">
              <p className={`font-bold text-2xl ${s.color}`}>{s.value}</p>
              <p className="text-white/40 text-xs mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Generador */}
        <div className="card border border-primary-500/30 bg-primary-500/5 space-y-4">
          <h2 className="text-white font-semibold text-sm flex items-center gap-2">
            <QrCode className="w-4 h-4 text-primary-400" /> Generar nuevos QRs
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="input-label text-xs">Cantidad (máx. 100)</label>
              <input
                type="number" min={1} max={100}
                value={cantidad}
                onChange={e => setCantidad(Number(e.target.value))}
                className="input-field text-sm py-2"
              />
            </div>
            <div>
              <label className="input-label text-xs">Lote / Nombre del grupo</label>
              <input
                value={lote}
                onChange={e => setLote(e.target.value)}
                placeholder="Ej: Medellín-Dic"
                className="input-field text-sm py-2"
              />
            </div>
            <div className="col-span-2">
              <label className="input-label text-xs">Notas (opcional)</label>
              <input
                value={notas}
                onChange={e => setNotas(e.target.value)}
                placeholder="Ej: Entrega en evento Moto Rally 2026"
                className="input-field text-sm py-2"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={generarSeriales}
              disabled={generando}
              className="btn-primary flex items-center gap-2 text-sm py-2.5 flex-1"
            >
              <Plus className="w-4 h-4" />
              {generando ? 'Generando…' : `Generar ${cantidad} QR${cantidad > 1 ? 's' : ''}`}
            </button>
            {disponibles > 0 && (
              <button
                onClick={descargarTodos}
                className="btn-secondary flex items-center gap-2 text-sm py-2.5"
              >
                <Download className="w-4 h-4" /> Descargar todos
              </button>
            )}
          </div>
        </div>

        {/* Lista seriales */}
        {cargando ? (
          <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="skeleton h-20 rounded-2xl" />)}</div>
        ) : seriales.length === 0 ? (
          <div className="text-center py-10 text-white/30">
            <QrCode className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>Aún no hay QRs generados</p>
          </div>
        ) : (
          <div className="space-y-2">
            {seriales.map(s => (
              <div key={s.id} className={`card border transition-colors ${
                s.estado === 'DISPONIBLE' ? 'border-white/10' :
                s.estado === 'USADO'      ? 'border-blue-500/20 bg-blue-500/5' :
                'border-red-500/10 opacity-50'
              }`}>
                <div className="flex items-center gap-3">
                  {/* Icono */}
                  <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center shrink-0">
                    <QrCode className="w-5 h-5 text-white/40" />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-white font-mono font-semibold text-sm">{s.serial}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${ESTADO_STYLE[s.estado]}`}>
                        {s.estado}
                      </span>
                      {s.lote && <span className="text-[10px] text-white/30">{s.lote}</span>}
                    </div>
                    {s.estado === 'USADO' && s.usuarios && (
                      <p className="text-blue-300/70 text-xs mt-0.5">
                        👤 {s.usuarios.nombre_completo} · {s.usuarios.email}
                      </p>
                    )}
                    {s.estado === 'USADO' && s.usado_at && (
                      <p className="text-white/20 text-[10px]">Usado: {formatFecha(s.usado_at)}</p>
                    )}
                    {s.estado === 'DISPONIBLE' && (
                      <p className="text-white/20 text-[10px] font-mono truncate">
                        {BASE_URL}/registro?ref={s.serial}
                      </p>
                    )}
                  </div>

                  {/* Acciones */}
                  <div className="flex gap-1.5 shrink-0">
                    {s.estado === 'DISPONIBLE' && (
                      <>
                        <button
                          onClick={() => copiarLink(s.serial)}
                          className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-colors"
                          title="Copiar link"
                        >
                          {copiado === s.serial
                            ? <CheckCircle className="w-4 h-4 text-accent-400" />
                            : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => descargarQR(s.serial)}
                          disabled={descargando === s.serial}
                          className="p-2 rounded-lg bg-primary-500/10 hover:bg-primary-500/20 text-primary-400 transition-colors"
                          title="Descargar QR"
                        >
                          <Download className={`w-4 h-4 ${descargando === s.serial ? 'animate-bounce' : ''}`} />
                        </button>
                        <button
                          onClick={() => desactivar(s.id)}
                          className="p-2 rounded-lg bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 transition-colors"
                          title="Desactivar"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => eliminar(s.id)}
                      className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  )
}
