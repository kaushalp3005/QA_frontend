'use client'

import { useCallback, useEffect, useState } from 'react'

import { useCompany } from '@/contexts/CompanyContext'
import { npdApi, type Formulation } from '@/lib/api/npdFormulations'

/** Every formulation, with a reload for after a delete. */
export function useFormulations() {
  const { currentCompany } = useCompany()
  const [items, setItems] = useState<Formulation[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState('')

  const load = useCallback(async () => {
    if (!currentCompany) return
    try {
      setItems(await npdApi.list(currentCompany))
      setFailed('')
    } catch (err: any) {
      setFailed(err?.message || 'Could not load formulations.')
    } finally {
      setLoading(false)
    }
  }, [currentCompany])

  useEffect(() => {
    load()
  }, [load])

  return { items, loading, failed, load }
}
