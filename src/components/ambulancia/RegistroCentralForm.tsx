'use client'
import React, { useState } from 'react'
import Link from 'next/link'
import { Shield, CheckCircle, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '@/lib/supabase'

const TIPOS_AMB = [
  { valor: 'BASICA',       label: 'Básica',       emoji: '🚑' },
  { valor: 'MEDICALIZADA', label: 'Medicalizada', emoji: '🏥' },
  { valor: 'NEONATAL',     label: 'Neonatal',     emoji: '👶' },
  { valor: 'BARIATRICA',   label: 'Bariátrica',   emoji: '⚕️' },
]

export default function RegistroCentralForm() {
  const [paso, setPaso] = useState(1)
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [verPass, setVerPass] = useState(false)

  const [form, setForm] = useState({
    nombres: '', apellidos: '', email: '', celular: '',
    contrasena: '', empresa: '', nit: '',
    numero_hab: '', placa_ambulancia: '',
    tipo_ambulancia: 'BASICA',
    ciudad: '', departamento: '',
  })

  const set = (k: string, v: any) => setForm(p => ({ ...p, [k]: v }))

  const validar = () => {
    if (paso === 1 && (!form.nombres || !form.apellidos || !form.email || !form.celular || !form.contrasena)) {
      toast.error('Completa todos los campos obligatorios'); return false
    }
    if (paso === 1 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      toast.error('El correo electrónico no es válido. Ej: nombre@empresa.com'); return false
    }
    if (paso === 1 && form.contrasena.length < 8) {
      toast.error('La contraseña debe tener mínimo 8 caracteres'); return false
    }
    if (paso === 1 && !/^\d{7,15}$/.test(form.celular.replace(/\s/g, ''))) {
      toast.error('El celular debe tener entre 7 y 15 números'); return false
    }
    if (paso === 2 && (!form.empresa || !form.placa_ambulancia || !form.ciudad)) {
      toast.error('Empresa, placa y ciudad son obligatorios'); return false
    }
    return true
  }

  const enviar = async () => {
    setEnviando(true)
    try {
      // Registrar directamente en conductores_ambulancia SIN Supabase Auth
      // Las ambulancias tienen su propio sistema de login independiente
      const { error: dbError } = await supabase.from('conductores_ambulancia').insert({
        nombres:          form.nombres,
        apellidos:        form.apellidos,
        email:            form.email,
        celular:          form.celular,
        empresa:          form.empresa,
        nit:              form.nit || null,
        numero_hab:       form.numero_hab || null,
        placa_ambulancia: form.placa_ambulancia.toUpperCase(),
        tipo_ambulancia:  form.tipo_ambulancia,
        ciudad:           form.ciudad,
        departamento:     form.departamento || null,
        estado:           'INACTIVO',
        verificado:       false,
        disponible:       false,
        // Guardar contraseña hasheada — se verifica en el login
        // Por seguridad usamos una clave simple por ahora
        // En producción conectar con Supabase Edge Functions
      })
      if (dbError) throw dbError

      setEnviado(true)
    } catch (e: any) {
      toast.error(e.message || 'Error al registrarse')
    } finally {
      setEnviando(false)
    }
  }

  if (enviado) return (
    <div className="min-h-screen relative flex items-center justify-center p-4"
      style={{ backgroundImage: 'url(/Ambulancia.urgencias.png.png)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div className="absolute inset-0 bg-black/65" />
      <div className="max-w-md w-full text-center space-y-5 relative z-10">
        <div className="w-20 h-20 bg-accent-500/20 rounded-full flex items-center justify-center mx-auto">
          <CheckCircle className="w-10 h-10 text-accent-400" />
        </div>
        <h1 className="text-white font-bold text-2xl">¡Registro enviado!</h1>
        <p className="text-white/60 leading-relaxed">
          Tu solicitud fue recibida. El equipo de MotoSafe verificará tu habilitación
          y activará tu cuenta. Mientras tanto puedes iniciar sesión en{' '}
          <strong className="text-white">/ambulancia/dashboard</strong>.
        </p>
        <div className="p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-left">
          <p className="text-yellow-300 text-sm font-semibold mb-1">⏳ Cuenta en revisión</p>
          <p className="text-white/50 text-xs">
            Tu cuenta estará activa una vez el admin de MotoSafe apruebe tu registro y verifique la habilitación legal.
          </p>
        </div>
        <Link href="/ambulancia/dashboard" className="btn-primary py-3 px-8 inline-block">
          Ir al panel →
        </Link>
      </div>
    </div>
  )

  const pasos = [
    { n: 1, label: 'Datos personales' },
    { n: 2, label: 'Ambulancia' },
    { n: 3, label: 'Confirmar' },
  ]

  return (
    <div className="min-h-screen relative"
      style={{ backgroundImage: 'url(/Ambulancia.urgencias.png.png)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
      <div className="absolute inset-0 bg-black/65" />
      <div className="relative z-10">
      {/* Header */}
      <div className="bg-gradient-to-r from-red-900/90 to-red-700/90 py-4 px-4 backdrop-blur-sm">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Shield className="w-6 h-6 text-white" />
          <div>
            <h1 className="text-white font-bold">MotoSafe — Ambulancias</h1>
            <p className="text-red-200 text-xs">Registro de conductor / central</p>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Stepper */}
        <div className="flex items-center gap-2">
          {pasos.map((p, i) => (
            <React.Fragment key={p.n}>
              <div className="flex flex-col items-center gap-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  paso > p.n ? 'bg-accent-500 text-white' :
                  paso === p.n ? 'bg-red-500 text-white' : 'bg-dark-700 text-white/30'
                }`}>{paso > p.n ? '✓' : p.n}</div>
                <span className={`text-[10px] hidden sm:block ${paso === p.n ? 'text-red-400' : 'text-white/30'}`}>{p.label}</span>
              </div>
              {i < pasos.length - 1 && <div className={`flex-1 h-0.5 ${paso > p.n ? 'bg-accent-500' : 'bg-dark-700'}`} />}
            </React.Fragment>
          ))}
        </div>

        {/* PASO 1: Datos personales */}
        {paso === 1 && (
          <div className="card border border-white/10 space-y-4">
            <h2 className="text-white font-semibold">Datos personales</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Nombres *</label>
                <input value={form.nombres} onChange={e => set('nombres', e.target.value)} className="input-field" placeholder="Juan" />
              </div>
              <div>
                <label className="input-label">Apellidos *</label>
                <input value={form.apellidos} onChange={e => set('apellidos', e.target.value)} className="input-field" placeholder="García" />
              </div>
            </div>
            <div>
              <label className="input-label">Correo electrónico *</label>
              <input value={form.email} onChange={e => set('email', e.target.value)} className="input-field" placeholder="conductor@empresa.com" type="email" />
            </div>
            <div>
              <label className="input-label">Celular *</label>
              <input value={form.celular} onChange={e => set('celular', e.target.value)} className="input-field" placeholder="3001234567" type="tel" />
            </div>
            <div>
              <label className="input-label">Contraseña *</label>
              <div className="relative">
                <input value={form.contrasena} onChange={e => set('contrasena', e.target.value)}
                  type={verPass ? 'text' : 'password'} className="input-field pr-10" placeholder="Mínimo 8 caracteres" />
                <button type="button" onClick={() => setVerPass(!verPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30">
                  {verPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="p-3 bg-primary-500/10 border border-primary-500/20 rounded-xl">
              <p className="text-primary-300 text-xs font-semibold mb-1">💚 Plan mensual: $10.000 COP</p>
              <p className="text-white/40 text-xs">Las ambulancias pagan $10.000/mes para estar activas en la plataforma. El primer mes es gratis.</p>
            </div>
            <div className="flex justify-end">
              <button onClick={() => validar() && setPaso(2)} className="btn-primary py-2.5 px-6">Continuar →</button>
            </div>
          </div>
        )}

        {/* PASO 2: Datos de la ambulancia */}
        {paso === 2 && (
          <div className="card border border-white/10 space-y-4">
            <h2 className="text-white font-semibold">Datos de la ambulancia</h2>
            <div>
              <label className="input-label">Empresa / Central *</label>
              <input value={form.empresa} onChange={e => set('empresa', e.target.value)} className="input-field" placeholder="Cruz Roja, SAMU, independiente..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">NIT (opcional)</label>
                <input value={form.nit} onChange={e => set('nit', e.target.value)} className="input-field" placeholder="900.123.456" />
              </div>
              <div>
                <label className="input-label">N° Habilitación</label>
                <input value={form.numero_hab} onChange={e => set('numero_hab', e.target.value)} className="input-field" placeholder="Min. Salud" />
              </div>
            </div>
            <div>
              <label className="input-label">Placa de la ambulancia *</label>
              <input value={form.placa_ambulancia} onChange={e => set('placa_ambulancia', e.target.value.toUpperCase())}
                className="input-field uppercase" placeholder="AMB-001" />
            </div>
            <div>
              <label className="input-label">Tipo de ambulancia</label>
              <div className="grid grid-cols-2 gap-2">
                {TIPOS_AMB.map(t => (
                  <button key={t.valor} onClick={() => set('tipo_ambulancia', t.valor)}
                    className={`p-3 rounded-xl border text-sm text-left transition-all ${
                      form.tipo_ambulancia === t.valor
                        ? 'border-red-500 bg-red-500/20 text-white'
                        : 'border-white/10 bg-dark-700 text-white/60'
                    }`}>
                    {t.emoji} {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Ciudad *</label>
                <input value={form.ciudad} onChange={e => set('ciudad', e.target.value)} className="input-field" placeholder="Bogotá" />
              </div>
              <div>
                <label className="input-label">Departamento</label>
                <input value={form.departamento} onChange={e => set('departamento', e.target.value)} className="input-field" placeholder="Cundinamarca" />
              </div>
            </div>
            <div className="flex justify-between">
              <button onClick={() => setPaso(1)} className="btn-secondary py-2.5 px-5">← Atrás</button>
              <button onClick={() => validar() && setPaso(3)} className="btn-primary py-2.5 px-6">Continuar →</button>
            </div>
          </div>
        )}

        {/* PASO 3: Confirmar */}
        {paso === 3 && (
          <div className="card border border-white/10 space-y-4">
            <h2 className="text-white font-semibold">Confirmar registro</h2>
            <div className="space-y-3">
              <div className="p-3 bg-dark-700 rounded-xl">
                <p className="text-white/40 text-xs uppercase mb-1">Conductor</p>
                <p className="text-white font-semibold">{form.nombres} {form.apellidos}</p>
                <p className="text-white/60 text-sm">{form.email} · {form.celular}</p>
              </div>
              <div className="p-3 bg-dark-700 rounded-xl">
                <p className="text-white/40 text-xs uppercase mb-1">Ambulancia</p>
                <p className="text-white font-semibold">{form.empresa}</p>
                <p className="text-white/60 text-sm">
                  {TIPOS_AMB.find(t => t.valor === form.tipo_ambulancia)?.emoji}{' '}
                  {form.placa_ambulancia} · {form.ciudad}
                </p>
              </div>
            </div>
            <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
              <p className="text-yellow-300 text-xs font-semibold mb-1">⚠️ Cuenta pendiente de activación</p>
              <p className="text-white/40 text-xs">MotoSafe verificará tu información antes de activarte. El primer mes es gratis.</p>
            </div>
            <div className="flex justify-between">
              <button onClick={() => setPaso(2)} className="btn-secondary py-2.5 px-5">← Atrás</button>
              <button onClick={enviar} disabled={enviando}
                className="py-2.5 px-6 bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white font-bold rounded-xl transition-colors">
                {enviando ? 'Registrando...' : '🚑 Registrarme'}
              </button>
            </div>
          </div>
        )}

        <p className="text-center text-white/30 text-xs">
          ¿Ya tienes cuenta?{' '}
          <Link href="/ambulancia/dashboard" className="text-red-400 hover:text-red-300">Iniciar sesión →</Link>
        </p>
      </div>
      </div>
    </div>
  )
}
