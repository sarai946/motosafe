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
  // Evita clickjacking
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
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://unpkg.com https://maps.googleapis.com https://maps.google.com",
      "style-src 'self' 'unsafe-inline' https://unpkg.com",
      "img-src 'self' data: blob: https://*.supabase.co https://*.openstreetmap.org https://maps.googleapis.com https://maps.gstatic.com https://*.google.com https://motosafe-epce.vercel.app",
      "font-src 'self' data:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://overpass.kumi.systems https://overpass-api.de https://nominatim.openstreetmap.org",
      "frame-src 'self' https://maps.google.com https://www.google.com https://*.openstreetmap.org",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
    ].join('; '),
  },
]

const nextConfig = {
  images: {
    domains: [
      'mpjmbuuangtqllvgfocg.supabase.co',
      'lh3.googleusercontent.com',
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ]
  },
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', 'motosafe-epce.vercel.app'],
    },
  },
}

module.exports = nextConfig
