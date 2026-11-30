import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { subscription, userId } = await req.json()
    if (!subscription) return NextResponse.json({ error: 'Subscription requerida' }, { status: 400 })

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SECRET_KEY

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: 'Supabase no configurado' }, { status: 500 })
    }

    // Crear cliente dentro del handler, no al nivel del módulo
    const supabaseAdmin = createClient(supabaseUrl, supabaseKey)

    await supabaseAdmin.from('push_subscriptions').upsert({
      user_id: userId || null,
      endpoint: subscription.endpoint,
      keys: subscription.keys,
      updated_at: new Date(),
    }, { onConflict: 'endpoint' })

    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
