"use client"

import { useEffect, useState } from "react"
import { KeyRound } from "lucide-react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { adminCodeForToday } from "@/lib/schedule"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: React.ReactNode
  confirmLabel: string
  destructive?: boolean
  /** Ask for the daily admin code before confirming. */
  requireCode?: boolean
  onConfirm: () => void | Promise<void>
}

/** One confirmation pattern for the whole app (replaces the browser's confirm / prompt / alert). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  requireCode,
  onConfirm,
}: Props) {
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setCode("")
      setError("")
      setBusy(false)
    }
  }, [open])

  const confirm = async () => {
    if (requireCode && code.trim() !== adminCodeForToday()) {
      setError("הקוד שגוי. נסו שוב.")
      return
    }
    setBusy(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch {
      setBusy(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent dir="rtl" className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription asChild><div>{description}</div></AlertDialogDescription>}
        </AlertDialogHeader>

        {requireCode && (
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              confirm()
            }}
          >
            <Label htmlFor="admin-code" className="flex items-center gap-1.5">
              <KeyRound className="size-4 text-muted-foreground" />
              קוד מנהל
            </Label>
            <Input
              id="admin-code"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={code}
              onChange={(e) => {
                setCode(e.target.value)
                setError("")
              }}
              aria-invalid={!!error}
              className="h-11 text-center text-lg tracking-widest"
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
          </form>
        )}

        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel disabled={busy}>ביטול</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            onClick={confirm}
            disabled={busy || (requireCode && !code)}
          >
            {busy ? "רגע…" : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
