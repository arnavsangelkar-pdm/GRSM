import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'GRSM Law - Complaint to Letter Converter',
  description: 'Convert complaint PDFs into initial letters',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

