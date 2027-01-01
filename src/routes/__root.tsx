/// <reference types="vite/client" />
import { THEME_CSS } from '@/lib/theme'
import {
  HeadContent,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from '@/components/ui/sonner'
import type { ReactNode } from 'react'
import indexCss from '../index.css?url'

/** Runs before anything is painted, so nobody gets a flash of the wrong colours */
const themeInitScript = `(function(){try{var t=localStorage.getItem('theme');var d=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`

const queryClient = new QueryClient()

/** The page the game is on: what goes in the head of it, and what everything else is wrapped in */
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { title: 'GORE-DON | Three crates came aboard' },
      { name: 'description', content: 'A handmade VR horror game for your browser. Three things got loose in the cargo hold.' },
      { name: 'application-name', content: 'GORE-DON' },
      { name: 'apple-mobile-web-app-title', content: 'GORE-DON' },
      { name: 'theme-color', content: '#0e100f' },
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: 'GORE-DON | Three crates came aboard' },
      { property: 'og:description', content: 'A handmade VR horror game for your browser. Three things got loose in the cargo hold.' },
      { property: 'og:site_name', content: 'GORE-DON' },
      { property: 'og:locale', content: 'en_US' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'stylesheet', href: indexCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'apple-touch-icon', href: '/app-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* First, so that it runs before the first paint */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <HeadContent />
        {/* The colours every screen in the game is lit in, shared with the watch and the wall monitors */}
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                { '@type': 'WebSite', name: 'GORE-DON', url: '/' },
                { '@type': 'Organization', name: 'GORE-DON', url: '/', sameAs: [] },
              ],
            }),
          }}
        />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          <Toaster />
          {children}
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}
