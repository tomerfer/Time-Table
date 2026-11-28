import type React from "react"
import type { Metadata, Viewport } from "next"
import { Heebo } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { DataProvider } from "@/components/data-provider"
import { MainNav } from "@/components/main-nav"
import { NotificationBanner } from "@/components/notification-banner"
import { Toaster } from "@/components/ui/sonner"

const heebo = Heebo({ subsets: ["hebrew", "latin"], variable: "--font-heebo", display: "swap" })

export const metadata: Metadata = {
  title: 'שיבוץ מתקנים · צוות חנ"ג תיכון אור',
  description: 'מערכת שיבוץ מתקנים לצוות חנ"ג תיכון אור',
  generator: "v0.app",
  icons: {
    icon: [{ url: "/icon-or.png", type: "image/png" }],
    apple: "/apple-icon-or.png",
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl" className={heebo.variable}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <MainNav />
        <main className="mx-auto w-full max-w-[1400px] px-3 pb-28 pt-4 sm:px-4 sm:pt-6 md:pb-10">
          <DataProvider>{children}</DataProvider>
        </main>
        <NotificationBanner />
        <Toaster theme="light" position="bottom-center" dir="rtl" richColors closeButton offset={{ bottom: 96 }} mobileOffset={{ bottom: 96 }} />
        <Analytics />
      </body>
    </html>
  )
}
