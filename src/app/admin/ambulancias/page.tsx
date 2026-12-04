'use client'
import React, { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  ChevronLeft, RefreshCw, Plus, CheckCircle,
  XCircle, Trash2, Phone, MapPin, Ambulance
} from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import Link from 'next/link'

interface Central {
  id: string
  nombres: string
  apellidos: string
  celular: string
  placa_ambulancia: string
  empresa: string
  tipo_ambulancia: string
  ciudad: string
  estado: string
  verificado: boolean
  created_at: string
}

const ESTADO_COLORS: Record<string, string> = {
  ACTIVO:   'bg-accent-500/20 text-accent-300',
  INACTIVO: 'bg-white/10 text-white/40',
  BLOQUEADO:'bg-red-500/20 text-red-300',
}

export default function AdminAmbulanciasPage() {
  const { esAdmin, cargando: authCargando } = useAuth()
  const router = useRouter()
  const [centrales, setCentrales] = useState<Central[]>([])
  const [cargando, setCargando] = useState(true)
  const [accionando, setAccionando] = useState<string | null>(null)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [form, setForm] = useState({
    nombres: '', apellidos: '', celular: '', placa_ambulancia: '',
    empresa: '', tipo_ambulancia: 'BASICA', ciudad: '',
  })
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!authCargando && !esAdmin) router.push('/dashboard')
  }, [esAdmin, authCargando, router])

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('conductores_ambulancia')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) toast.error('Error cargando centrales')
    setCentrales((data as Central[]) || [])
    setCargando(false)
  }, [])

  useEffect(() => { if (esAdmin) cargar() }, [esAdmin, cargar])

  const cambiarEstado = async (id: string, estado: string) => {
    setAccionando(id)
    const { error } = await supabase
      .from('conductores_ambulancia')
      .update({ estado })
      .eq('id', id)
    if (error) { toast.error('Error'); setAccionando(null); return }
    toast.success(`Estado actualizado: ${estado}`)
    cargar()
    setAccionando(null)
  }

  const toggleVerificado = async (central: Central) => {
    setAccionando(central.id)
    const { error } = await supabase
      .from('conductores_ambulancia')
      .update({ verificado: !central.verificado })
      .eq('id', central.id)
    if (error) { toast.error('Error'); setAccionando(null); return }
    toast.success(central.verificado ? 'Verificación retirada' : 'Central verificada ✅')
    cargar()
    setAccionando(null)
  }

  const eliminar = async (id: string) => {
    if (!confirm('¿Eliminar esta central? Esta acción no se puede deshacer.')) return
    setAccionando(id)
    const { error } = await supabase
      .from('conductores_ambulancia')
      .delete()
      .eq('id', id)
    if (error) { toast.error('Error al eliminar'); setAccionando(null); return }
    toast.success('Central eliminada')
    cargar()
    setAccionando(null)
  }

  const agregar = async () => {
    if (!form.nombres || !form.celular || !form.empresa || !form.placa_ambulancia) {
      toast.error('Completa los campos obligatorios')
      return
    }
    setGuardando(true)
    const { error } = await supabase.from('conductores_ambulancia').insert({
      ...form,
      estado: 'ACTIVO',
      verificado: true,
      calificacion: 5.0,
      total_servicios: 0,
    })
    if (error) { toast.error('Error al agregar'); setGuardando(false); return }
    toast.success('Central agregada ✅')
    setMostrarForm(false)
    setForm({ nombres: '', apellidos: '', celular: '', placa_ambulancia: '', empresa: '', tipo_ambulancia: 'BASICA', ciudad: '' })
    cargar()
    setGuardando(false)
  }

  if (authCargando || !esAdmin) return null

  return (
    <DashboardLayout>
      <div className="p-4 md:p-6 max-w-4xl space-y-5">

        {/* Header */}
        <div className="flex items-center gap-3">
          <Link href="/admin" className="p-2 text-white/40 hover:text-white transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-white font-display font-bold text-2xl">Centrales de ambulancia</h1>
            <p className="text-white/40 text-sm">{centrales.length} registradas</p>
          </div>
          <button onClick={cargar} className="p-2 text-white/40 hover:text-white">
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setMostrarForm(!mostrarForm)}
            className="flex items-center gap-1.5 px-3 py-2 bg-accent-500/20 hover:bg-accent-500/30 text-accent-300 text-sm font-medium rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" /> Agregar
          </button>
        </div>

        {/* Formulario agregar */}
        {mostrarForm && (
          <div className="card border border-accent-500/30 bg-accent-500/5 space-y-3">
            <h2 className="text-white font-semibold text-sm">🚑 Nueva central de ambulancia</h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'nombres',         label: 'Nombres *',          placeholder: 'Juan' },
                { key: 'apellidos',       label: 'Apellidos',          placeholder: 'García' },
                { key: 'celular',         label: 'Celular *',          placeholder: '3001234567' },
                { key: 'placa_ambulancia',label: 'Placa ambulancia *', placeholder: 'ABC123' },
                { key: 'empresa',         label: 'Empresa / Central *',placeholder: 'Cruz Roja' },
                { key: 'ciudad',          label: 'Ciudad',             placeholder: 'Bogotá' },
              ].map(f => (
                <div key={f.key}>
                  <label className="input-label text-xs">{f.label}</label>
                  <input
                    value={(form as any)[f.key]}
                    onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    className="input-field text-sm py-2"
                  />
                </div>
              ))}
              <div>
                <label className="input-label text-xs">Tipo</label>
                <select
                  value={form.tipo_ambulancia}
                  onChange={e => setForm({ ...form, tipo_ambulancia: e.target.value })}
                  className="input-field text-sm py-2"
                >
                  {['BASICA', 'MEDICALIZADA', 'NEONATAL', 'AEREA'].map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setMostrarForm(false)} className="btn-secondary text-sm py-2 flex-1">Cancelar</button>
              <button onClick={agregar} disabled={guardando} className="btn-primary text-sm py-2 flex-1">
                {guardando ? 'Guardando…' : '✅ Guardar'}
              </button>
            </div>
          </div>
        )}

        {/* Lista */}
        {cargando ? (
          <div className="space-y-3">
            {[1,2,3].map(i => <div key={i} className="skeleton h-28 rounded-2xl" />)}
          </div>
        ) : centrales.length === 0 ? (
          <div className="text-center py-12 text-white/30">
            <Ambulance className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No hay centrales registradas</p>
            <button onClick={() => setMostrarForm(true)} className="mt-3 btn-primary text-sm py-2 px-4">
              Agregar primera central
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {centrales.map(c => (
              <div key={c.id} className="card border border-white/10 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-white font-semibold text-sm">{c.nombres} {c.apellidos}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${ESTADO_COLORS[c.estado] || ESTADO_COLORS.INACTIVO}`}>
                        {c.estado}
                      </span>
                      {c.verificado && <span className="text-[10px] px-2 py-0.5 rounded-full bg-accent-500/20 text-accent-300">✅ Verificado</span>}
                    </div>
                    <p className="text-white/60 text-xs mt-0.5">🏥 {c.empresa} · {c.tipo_ambulancia}</p>
                    <div className="flex gap-3 mt-1 text-white/40 text-xs">
                      <span>🚑 {c.placa_ambulancia}</span>
                      {c.ciudad && <span><MapPin className="w-3 h-3 inline" /> {c.ciudad}</span>}
                      <span><Phone className="w-3 h-3 inline" /> {c.celular}</span>
                    </div>
                  </div>
                </div>

                {/* Acciones */}
                <div className="flex gap-2 flex-wrap">
                  <select
                    value={c.estado}
                    onChange={e => cambiarEstado(c.id, e.target.value)}
                    disabled={accionando === c.id}
                    className="text-xs bg-dark-700 border border-white/10 text-white rounded-lg px-2 py-1.5"
                  >
                    {['ACTIVO', 'INACTIVO', 'BLOQUEADO'].map(e => <option key={e} value={e}>{e}</option>)}
                  </select>

                  <button
                    onClick={() => toggleVerificado(c)}
                    disabled={accionando === c.id}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      c.verificado
                        ? 'bg-white/5 hover:bg-white/10 text-white/50'
                        : 'bg-accent-500/10 hover:bg-accent-500/20 text-accent-400'
                    }`}
                  >
                    <CheckCircle className="w-3 h-3" />
                    {c.verificado ? 'Quitar verificación' : 'Verificar'}
                  </button>

                  <button
                    onClick={() => eliminar(c.id)}
                    disabled={accionando === c.id}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors ml-auto"
                  >
                    <Trash2 className="w-3 h-3" /> Eliminar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
