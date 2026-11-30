'use client'

import type { ReactNode } from 'react'
import { useFormShortcutsBlocked } from '@/lib/useFormRestrictions'

/**
 * Renders its children except for the accounts in NO_FORM_SHORTCUTS_EMAILS —
 * wrap a Fill / tick-all / Recreate control (or the hint that explains it) to
 * hide it from them without threading a flag through the component.
 */
export default function ShortcutGate({ children }: { children: ReactNode }) {
  const blocked = useFormShortcutsBlocked()
  return blocked ? null : <>{children}</>
}
