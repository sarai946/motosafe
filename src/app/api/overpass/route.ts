import { NextRequest, NextResponse } from 'next/server'

const ENDPOINTS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.openstreetmap.ru/api/interpreter',
  'https://overpass-api.de/api/interpreter',
]

export async function POST(req: NextRequest) {
  try {
    const { query } = await req.json()
    if (!query) return NextResponse.json({ error: 'Query requerida' }, { status: 400 })

    for (const endpoint of ENDPOINTS) {
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 25000)

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
          signal: controller.signal,
        })
        clearTimeout(timer)

        if (!res.ok) continue

        const data = await res.json()
        return NextResponse.json(data)
      } catch {
        continue
      }
    }

    return NextResponse.json({ error: 'Servicio de mapas no disponible. Intenta en unos minutos.' }, { status: 503 })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
