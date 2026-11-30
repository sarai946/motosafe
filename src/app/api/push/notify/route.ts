import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { title, body, url, tag, urgent } = await req.json()

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_SECRET_KEY

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: 'Supabase no configurado' }, { status: 500 })
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseKey)

    // Obtener suscripciones
    const { data: subs } = await supabaseAdmin
      .from('push_subscriptions')
      .select('endpoint, keys')

    if (!subs || subs.length === 0) {
      return NextResponse.json({ ok: true, sent: 0 })
    }

    const vapidPublic  = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    const vapidPrivate = process.env.VAPID_PRIVATE_KEY
    const vapidEmail   = process.env.VAPID_EMAIL || 'mailto:admin@motosafe.app'

    if (!vapidPublic || !vapidPrivate) {
      return NextResponse.json({ error: 'VAPID no configurado' }, { status: 500 })
    }

    // Importar web-push con import dinámico
    const webpush = await import('web-push')
    webpush.default.setVapidDetails(vapidEmail, vapidPublic, vapidPrivate)

    const payload = JSON.stringify({ title, body, url, tag, urgent })
    let sent = 0

    await Promise.allSettled(
      subs.map(async (sub: any) => {
        try {
          await webpush.default.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            payload
          )
          sent++
        } catch {
          await supabaseAdmin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
        }
      })
    )

    return NextResponse.json({ ok: true, sent })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
