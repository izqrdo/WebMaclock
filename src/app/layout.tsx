import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './globals.css'
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: 'WebMaclock',
  description: 'A classic Macintosh desk clock, built for the web.',
}
export const viewport: Viewport = { viewportFit: 'cover' }

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={cn("font-sans", geist.variable)}><body>{children}</body></html>
}
