'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

import { useCompany } from '@/contexts/CompanyContext'
import { npdApi, type Formulation } from '@/lib/api/npdFormulations'

/** The formulation named by the route's [id]. */
export function useFormulation() {
  const { id } = useParams<{ id: string }>()
  const { currentCompany } = useCompany()
  const [formulation, setFormulation] = useState<Formulation | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!currentCompany) return
    let live = true
    setError('')
    npdApi
      .get(currentCompany, Number(id))
      .then((f) => live && setFormulation(f))
      .catch((err) => live && setError(err?.message || 'Could not load the formulation.'))
    return () => {
      live = false
    }
  }, [currentCompany, id])

  return { formulation, setFormulation, error, company: currentCompany }
}
