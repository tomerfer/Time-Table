"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { CalendarDays, Settings } from "lucide-react"
import { cn } from "@/lib/utils"

const LINKS = [
  { href: "/schedule", label: "מערכת שעות", icon: CalendarDays },
  { href: "/settings", label: "הגדרות", icon: Settings },
]

/** The school logo on a white tile, so its colours stay true on the dark header. */
function Logo() {
  return (
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1 shadow-[0_8px_20px_-8px_rgb(0_0_0/0.6)] ring-1 ring-white/40 sm:size-14">
      <Image src="/logo-or.png" alt="תיכון אור" width={96} height={96} className="size-full object-contain" priority />
    </span>
  )
}

export function MainNav() {
  const pathname = usePathname()

  return (
    <>
      <header className="no-print sticky top-0 z-40 bg-ink-hero text-white shadow-[0_10px_30px_-18px_rgb(15_23_42/0.8)]">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-4 sm:h-20">
          <Link href="/schedule" className="flex min-w-0 items-center gap-3">
            <Logo />
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[17px] font-extrabold tracking-tight sm:text-lg">שיבוץ מתקנים</div>
              <div className="truncate text-xs font-medium text-white/60">צוות חנ&quot;ג · תיכון אור</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 rounded-2xl bg-white/8 p-1 ring-1 ring-white/10 md:flex" aria-label="ניווט ראשי">
            {LINKS.map(({ href, label, icon: Icon }) => {
              const active = pathname.startsWith(href)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition",
                    active ? "bg-white text-ink shadow-sm" : "text-white/70 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </Link>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Phone: floating glass tab bar, within thumb reach */}
      <nav
        className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-2 gap-1 rounded-2xl bg-ink/92 p-1.5 shadow-[0_16px_40px_-12px_rgb(15_23_42/0.6)] ring-1 ring-white/10 backdrop-blur-xl md:hidden"
        aria-label="ניווט ראשי"
      >
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition",
                active ? "bg-white text-ink shadow-sm" : "text-white/65 active:bg-white/10",
              )}
            >
              <Icon className="size-[18px]" />
              {label}
            </Link>
          )
        })}
      </nav>
    </>
  )
}
