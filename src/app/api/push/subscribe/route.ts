import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
)

export async function POST(req: NextRequest) {
  try {
    const { subscription, userId } = await req.json()
    if (!subscription) return NextResponse.json({ error: 'Subscription requerida' }, { status: 400 })

    // Guardar suscripción en Supabase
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
