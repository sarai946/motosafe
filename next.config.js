/** @type {import('next').NextConfig} */

const securityHeaders = [
  // HTTPS obligatorio por 1 año
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains; preload',
  },
  // Evita que el browser adivine el tipo de contenido
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  // Evita clickjacking (permite mismo origen para iframes internos)
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN',
  },
  // Controla información del referrer
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  // Permisos de APIs del navegador
  {
    key: 'Permissions-Policy',
    value: 'camera=self, geolocation=self, microphone=(), payment=()',
  },
  // Protección XSS para navegadores antiguos
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  // Content Security Policy
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://unpkg.com https://maps.googleapis.com https://maps.google.com https://checkout.nequi.wompi.co",
      "style-src 'self' 'unsafe-inline' https://unpkg.com https://checkout.nequi.wompi.co",
      "img-src 'self' data: blob: https://*.supabase.co https://*.openstreetmap.org https://maps.googleapis.com https://maps.gstatic.com https://*.google.com https://motosafe-epce.vercel.app https://checkout.nequi.wompi.co",
      "font-src 'self' data: https://checkout.nequi.wompi.co",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://overpass.kumi.systems https://overpass-api.de https://nominatim.openstreetmap.org https://checkout.nequi.wompi.co https://production.wompi.co",
      "frame-src 'self' https://maps.google.com https://www.google.com https://*.openstreetmap.org https://checkout.nequi.wompi.co",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
    ].join('; '),
  },
]

const nextConfig = {
  // Compresión gzip para respuestas más rápidas
  compress: true,

  // Optimización de imágenes
  images: {
    domains: [
      'mpjmbuuangtqllvgfocg.supabase.co',
      'lh3.googleusercontent.com',
    ],
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
  },

  // Headers de seguridad en todas las rutas
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      // Cache para assets estáticos
      {
        source: '/icons/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/_next/static/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },

  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', 'motosafe-epce.vercel.app'],
    },
  },

  // Elimina logs de consola en producción
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error'] } : false,
  },
}

module.exports = nextConfig
