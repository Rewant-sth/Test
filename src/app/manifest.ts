import type { MetadataRoute } from 'next'

import { siteDescription, siteName, siteShortDescription, themeColor } from '@/lib/seo'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteName} \u2014 Lok Sewa Aayog Exam Preparation`,
    short_name: siteName,
    description: siteDescription || siteShortDescription,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: themeColor,
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}
