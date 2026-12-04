'use client'
import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Save, Eye } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import Link from 'next/link'

interface BotonesConfig {
  ambulancia: { activo: boolean; label: string; color: string; link: string }
  reten:       { activo: boolean; label: string; color: string }
  retenes:     { activo: boolean; label: string; color: string }
  apoyo:       { activo: boolean; label: string; color: string }
}

const DEFAULT_CONFIG: BotonesConfig = {
  ambulancia: { activo: true,  label: 'Ambulancia',    color: 'bg-red-600',   link: '/perfil/demo' },
  reten:      { activo: true,  label: 'Retén',         color: 'bg-yellow-600' },
  retenes:    { activo: true,  label: 'Retenes',       color: 'bg-blue-700'   },
  apoyo:      { activo: true,  label: 'Apoyo Motero',  color: 'bg-green-700'  },
}

const COLOR_OPTIONS = [
  { label: 'Rojo',      value: 'bg-red-600' },
  { label: 'Naranja',   value: 'bg-orange-600' },
  { label: 'Amarillo',  value: 'bg-yellow-600' },
  { label: 'Verde',     value: 'bg-green-700' },
  { label: 'Azul',      value: 'bg-blue-700' },
  { label: 'Morado',    value: 'bg-purple-700' },
  { label: 'Gris',      value: 'bg-gray-700' },
]

const EMOJI_MAP: Record<string, string> = {
  ambulancia: '🚑',
  reten:      '🚔',
  retenes:    '🗺️',
  apoyo:      '🏍️',
}

export default function AdminSOSPage() {
  const { esAdmin, cargando: authCargando } = useAuth()
  const router = useRouter()
  const [config, setConfig] = useState<BotonesConfig>(DEFAULT_CONFIG)
  const [guardando, setGuardando] = useState(false)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    if (!authCargando && !esAdmin) router.push('/dashboard')
  }, [esAdmin, authCargando, router])

  // Cargar config guardada
  useEffect(() => {
    if (!esAdmin) return
    supabase
      .from('configuracion')
      .select('valor')
      .eq('clave', 'sos_botones')
      .maybeSingle()
      .then(({ data }) => {
        if (data?.valor) {
          try { setConfig(JSON.parse(data.valor)) } catch {}
        }
        setCargando(false)
      })
  }, [esAdmin])

  const guardar = async () => {
    setGuardando(true)
    const { error } = await supabase
      .from('configuracion')
      .upsert({ clave: 'sos_botones', valor: JSON.stringify(config) }, { onConflict: 'clave' })
    if (error) {
      toast.error('Error al guardar. Verifica que la tabla "configuracion" exista.')
    } else {
      toast.success('✅ Burbuja SOS actualizada')
    }
    setGuardando(false)
  }

  const updateBtn = (key: keyof BotonesConfig, campo: string, valor: any) => {
    setConfig(prev => ({ ...prev, [key]: { ...prev[key], [campo]: valor } }))
  }

  if (authCargando || !esAdmin) return null

  const botones = Object.entries(config) as [keyof BotonesConfig, any][]

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-2xl space-y-6">

        {/* Header */}
        <div className="flex items-center gap-3">
          <Link href="/admin" className="p-2 text-white/40 hover:text-white transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-white font-display font-bold text-2xl">Burbuja SOS</h1>
            <p className="text-white/40 text-sm">Personaliza los botones del menú SOS</p>
          </div>
        </div>

        {/* Preview */}
        <div className="p-4 bg-dark-700 border border-white/10 rounded-2xl">
          <p className="text-white/40 text-xs mb-3 flex items-center gap-1"><Eye className="w-3 h-3" /> Vista previa</p>
          <div className="flex flex-col gap-2 w-fit">
            {botones.map(([key, btn]) => btn.activo && (
              <div
                key={key}
                className={`flex items-center gap-2 ${btn.color} text-white font-bold px-4 py-2.5 rounded-r-2xl shadow-lg text-sm`}
              >
                <span className="text-xl">{EMOJI_MAP[key]}</span>
                <span>{btn.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Configuración */}
        {cargando ? (
          <div className="space-y-3">{[1,2,3,4].map(i => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>
        ) : (
          <div className="space-y-3">
            {botones.map(([key, btn]) => (
              <div key={key} className="card border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{EMOJI_MAP[key]}</span>
                    <p className="text-white font-semibold text-sm capitalize">{key}</p>
                  </div>
                  {/* Toggle activo */}
                  <button
                    onClick={() => updateBtn(key, 'activo', !btn.activo)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors ${
                      btn.activo
                        ? 'bg-accent-500/20 text-accent-300'
                        : 'bg-white/5 text-white/30'
                    }`}
                  >
                    {btn.activo ? '✅ Visible' : '❌ Oculto'}
                  </button>
                </div>

                {btn.activo && (
                  <div className="grid grid-cols-2 gap-3">
                    {/* Label */}
                    <div>
                      <label className="input-label text-xs">Texto del botón</label>
                      <input
                        value={btn.label}
                        onChange={e => updateBtn(key, 'label', e.target.value)}
                        className="input-field text-sm py-2"
                        maxLength={20}
                      />
                    </div>

                    {/* Color */}
                    <div>
                      <label className="input-label text-xs">Color</label>
                      <select
                        value={btn.color}
                        onChange={e => updateBtn(key, 'color', e.target.value)}
                        className="input-field text-sm py-2"
                      >
                        {COLOR_OPTIONS.map(c => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Link (solo ambulancia) */}
                    {key === 'ambulancia' && (
                      <div className="col-span-2">
                        <label className="input-label text-xs">Link de acción</label>
                        <input
                          value={btn.link || ''}
                          onChange={e => updateBtn(key, 'link', e.target.value)}
                          className="input-field text-sm py-2"
                          placeholder="/perfil/demo"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Guardar */}
        <button
          onClick={guardar}
          disabled={guardando}
          className="w-full btn-primary py-3 flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" />
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>

        <p className="text-white/20 text-xs text-center">
          Los cambios se aplican en tiempo real para todos los usuarios.
        </p>
      </div>
    </DashboardLayout>
  )
}
