import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata: Metadata = {
  title: 'WebMaclock',
  description: 'A classic Macintosh desk clock, built for the web.',
}
export const viewport: Viewport = { viewportFit: 'cover' }

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className="font-sans"><body>{children}</body></html>
}
