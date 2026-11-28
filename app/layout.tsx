import type React from "react"
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { DataProvider } from "@/components/data-provider"
import { MainNav } from "@/components/main-nav"
import { NotificationBanner } from "@/components/notification-banner"

const _geist = Geist({ subsets: ["latin"] })
const _geistMono = Geist_Mono({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: 'שיבוץ מתקנים צוות חנ"ג תיכון אור',
  description: 'מערכת שיבוץ מתקנים לצוות חנ"ג תיכון אור',
  generator: "v0.app",
  icons: {
    icon: [
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    apple: "/apple-icon.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="he" dir="rtl">
      <body className={`font-sans antialiased`}>
        <DataProvider>
          <div className="min-h-screen flex flex-col">
            <MainNav />
            <main className="flex-1 container mx-auto p-4">{children}</main>
          </div>
          <NotificationBanner />
        </DataProvider>
        <Analytics />
      </body>
    </html>
  )
}
