'use client'
import React, { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  Users, Search, CheckCircle, XCircle, Shield,
  RefreshCw, ChevronLeft, MoreVertical, Crown
} from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import Link from 'next/link'

interface Usuario {
  id: string
  auth_id: string
  email: string
  nombre_completo: string
  role: string
  is_active: boolean
  created_at: string
}

const ROLES = ['user', 'admin', 'superadmin']
const ROLE_COLORS: Record<string, string> = {
  user: 'bg-white/10 text-white/50',
  admin: 'bg-blue-500/20 text-blue-300',
  superadmin: 'bg-purple-500/20 text-purple-300',
}

function formatFecha(f: string) {
  return new Date(f).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function AdminUsuariosPage() {
  const { esAdmin, cargando: authCargando } = useAuth()
  const router = useRouter()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [cargando, setCargando] = useState(true)
  const [busqueda, setBusqueda] = useState('')
  const [accionando, setAccionando] = useState<string | null>(null)

  useEffect(() => {
    if (!authCargando && !esAdmin) router.push('/dashboard')
  }, [esAdmin, authCargando, router])

  const cargar = useCallback(async () => {
    setCargando(true)
    let query = supabase
      .from('usuarios')
      .select('*')
      .order('created_at', { ascending: false })

    if (busqueda) {
      query = query.or(`email.ilike.%${busqueda}%,nombre_completo.ilike.%${busqueda}%`)
    }

    const { data, error } = await query
    if (error) toast.error('Error cargando usuarios')
    setUsuarios((data as Usuario[]) || [])
    setCargando(false)
  }, [busqueda])

  useEffect(() => {
    if (esAdmin) cargar()
  }, [esAdmin, cargar])

  const toggleActivo = async (usuario: Usuario) => {
    setAccionando(usuario.id)
    const { error } = await supabase
      .from('usuarios')
      .update({ is_active: !usuario.is_active })
      .eq('id', usuario.id)

    if (error) { toast.error('Error al actualizar'); setAccionando(null); return }
    toast.success(usuario.is_active ? 'Usuario bloqueado' : 'Usuario activado')
    cargar()
    setAccionando(null)
  }

  const cambiarRol = async (usuario: Usuario, nuevoRol: string) => {
    setAccionando(usuario.id)
    const { error } = await supabase
      .from('usuarios')
      .update({ role: nuevoRol })
      .eq('id', usuario.id)

    if (error) { toast.error('Error al cambiar rol'); setAccionando(null); return }
    toast.success(`Rol cambiado a ${nuevoRol}`)
    cargar()
    setAccionando(null)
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
            <h1 className="text-white font-display font-bold text-2xl">Usuarios</h1>
            <p className="text-white/40 text-sm">{usuarios.length} registrados</p>
          </div>
          <button onClick={cargar} className="p-2 text-white/40 hover:text-white transition-colors">
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Buscador */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o email…"
            className="input-field pl-10 w-full"
          />
        </div>

        {/* Lista */}
        {cargando ? (
          <div className="space-y-3">
            {[1,2,3,4,5].map(i => <div key={i} className="skeleton h-20 rounded-2xl" />)}
          </div>
        ) : usuarios.length === 0 ? (
          <div className="text-center py-12 text-white/30">
            <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No se encontraron usuarios</p>
          </div>
        ) : (
          <div className="space-y-2">
            {usuarios.map(u => (
              <div key={u.id} className={`card border transition-colors ${!u.is_active ? 'border-red-500/20 opacity-60' : 'border-white/10'}`}>
                <div className="flex items-center gap-3">
                  {/* Avatar */}
                  <div className="w-10 h-10 bg-primary-500/20 rounded-full flex items-center justify-center shrink-0 font-bold text-primary-400">
                    {u.nombre_completo?.charAt(0)?.toUpperCase() || 'U'}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-white font-medium text-sm truncate">{u.nombre_completo || '—'}</p>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[u.role] || ROLE_COLORS.user}`}>
                        {u.role}
                      </span>
                      {!u.is_active && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">Bloqueado</span>}
                    </div>
                    <p className="text-white/40 text-xs truncate">{u.email}</p>
                    <p className="text-white/20 text-[10px]">Registrado: {formatFecha(u.created_at)}</p>
                  </div>

                  {/* Acciones */}
                  <div className="flex flex-col gap-1.5 shrink-0">
                    {/* Cambiar rol */}
                    <select
                      value={u.role}
                      onChange={e => cambiarRol(u, e.target.value)}
                      disabled={accionando === u.id}
                      className="text-xs bg-dark-700 border border-white/10 text-white rounded-lg px-2 py-1 cursor-pointer"
                    >
                      {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>

                    {/* Bloquear/Activar */}
                    <button
                      onClick={() => toggleActivo(u)}
                      disabled={accionando === u.id}
                      className={`flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        u.is_active
                          ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400'
                          : 'bg-accent-500/10 hover:bg-accent-500/20 text-accent-400'
                      }`}
                    >
                      {u.is_active
                        ? <><XCircle className="w-3 h-3" /> Bloquear</>
                        : <><CheckCircle className="w-3 h-3" /> Activar</>
                      }
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
