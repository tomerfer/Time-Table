"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { CalendarDays, Settings, Trophy } from "lucide-react"
import { cn } from "@/lib/utils"

export function MainNav() {
  const pathname = usePathname()

  const links = [
    { href: "/schedule", label: "מערכת שעות", icon: CalendarDays },
    { href: "/settings", label: "הגדרות", icon: Settings },
  ]

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-lg">
            <Trophy className="h-6 w-6 text-white" />
          </div>
          <span className="font-bold text-xl text-gray-900 hidden md:block">שיבוץ מתקנים צוות חנ"ג תיכון אור</span>
        </div>

        <nav className="flex items-center gap-1 md:gap-4">
          {links.map((link) => {
            const Icon = link.icon
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors",
                  isActive ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
                )}
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
