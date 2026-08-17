import type { NextConfig } from "next";

const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : undefined;

const nextConfig: NextConfig = {
  // Partial Prerendering: public content ships in a static shell and only the
  // session-dependent parts render per request. src/lib/cache-tags.ts owns the
  // vocabulary those cached scopes are invalidated by.
  cacheComponents: true,
  images: {
    // Thumbnails, posters and banners all come out of Supabase storage.
    remotePatterns: [
      // YouTube thumbnails for the curated videos on the landing page. Fixed host, and the
      // path is derived from a video id we parsed ourselves, so nothing user-supplied
      // reaches the optimizer as a hostname.
      {
        protocol: "https" as const,
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
      },
      ...(supabaseHost
        ? [
            {
              protocol: "https" as const,
              hostname: supabaseHost,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : []),
    ],
    // Next 16 only honours qualities listed here and silently falls back to the default
    // otherwise, which is why `quality={85}` on a component did nothing until this existed.
    // 85 is for the YouTube stills: they arrive already JPEG-compressed, and re-encoding a
    // compressed photo at 75 compounds the artefacts.
    qualities: [75, 85],
    // Storage URLs are stable and replacing an image writes a new path, so the
    // optimizer can hold its variants far longer than the 60s default.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
};

export default nextConfig;
