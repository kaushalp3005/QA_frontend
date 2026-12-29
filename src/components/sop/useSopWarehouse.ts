'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { getStoredWarehouse } from '@/components/ui/WarehouseSelector'
import { isSopWarehouse, LIBRARIES, type SopLibraryKey, type SopWarehouse } from '@/lib/api/sop'
import { lockedWarehouse } from '@/lib/warehouseAccess'

/**
 * Which plant's SOP library a page shows (lib/api/sop.ts, SOP_WAREHOUSES).
 *
 * It lives in the URL as ?warehouse=, so links to a document and the back link
 * keep the plant. Without one, the page opens on the warehouse selected in the
 * top bar. An account pinned to one plant always gets that plant and cannot
 * switch (the backend clamps it too).
 *
 * `warehouse` is null until mounted: the stored selection is only readable in
 * the browser, and loading nothing until then keeps a page from first fetching
 * the wrong plant. For a library that is not kept per plant (Specifications)
 * the answer is always null and nothing waits on it.
 */
export function useSopWarehouse(library: SopLibraryKey) {
  const perPlant = LIBRARIES[library].perPlant
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const fromUrl = params.get('warehouse')?.toUpperCase()
  // Read once mounted: null = not known yet.
  const [account, setAccount] = useState<{ locked: SopWarehouse | null; stored: SopWarehouse } | null>(null)

  useEffect(() => {
    if (!perPlant) return
    const pinned = lockedWarehouse()
    const stored = getStoredWarehouse()
    setAccount({ locked: isSopWarehouse(pinned) ? pinned : null, stored: isSopWarehouse(stored) ? stored : 'W202' })
  }, [perPlant])

  const locked = account?.locked ?? null
  const warehouse: SopWarehouse | null =
    !perPlant || !account ? null : locked ?? (isSopWarehouse(fromUrl) ? fromUrl : account.stored)

  const setWarehouse = useCallback(
    (value: SopWarehouse) => {
      const next = new URLSearchParams(params.toString())
      next.set('warehouse', value)
      router.replace(`${pathname}?${next.toString()}`)
    },
    [params, pathname, router],
  )

  return { warehouse, setWarehouse, canSwitch: perPlant && !!account && locked === null, ready: !perPlant || warehouse !== null }
}
