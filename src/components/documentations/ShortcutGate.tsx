'use client'

import type { ReactNode } from 'react'
import { useFormShortcutsBlocked } from '@/lib/useFormRestrictions'

/**
 * Renders its children for super admins only (lib/useFormRestrictions.ts) —
 * wrap a Fill / tick-all / Recreate control (or the hint that explains it) to
 * hide it from everyone else without threading a flag through the component.
 */
export default function ShortcutGate({ children }: { children: ReactNode }) {
  const blocked = useFormShortcutsBlocked()
  return blocked ? null : <>{children}</>
}
