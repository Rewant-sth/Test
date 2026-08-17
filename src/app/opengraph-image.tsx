import { ImageResponse } from 'next/og'

import { siteName, siteTagline } from '@/lib/seo'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #18181b 0%, #0a0a0a 100%)',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <div
            style={{
              display: 'flex',
              width: 96,
              height: 96,
              borderRadius: 24,
              background: '#c81432',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="56" height="56" viewBox="0 0 48 48" fill="none">
              <path d="M14 32 L24 14 L34 32" stroke="white" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M17.5 25.5 L21.5 30 L30.5 20.5" stroke="white" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ display: 'flex', fontSize: 72, fontWeight: 700, color: '#fafafa' }}>
            <span style={{ fontWeight: 800 }}>Ace</span>Loksewa
          </div>
        </div>
        <div style={{ display: 'flex', marginTop: 28, fontSize: 32, color: '#a1a1aa' }}>{siteTagline}</div>
        <div style={{ display: 'flex', marginTop: 40, fontSize: 22, color: '#71717a', letterSpacing: 2 }}>
          {siteName.toUpperCase()} · LOK SEWA AAYOG EXAM PREP
        </div>
      </div>
    ),
    { ...size }
  )
}
