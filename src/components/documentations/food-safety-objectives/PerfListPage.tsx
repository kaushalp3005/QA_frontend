'use client'
import { Suspense } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Gauge, ListChecks } from 'lucide-react'
import DocListPage from '@/components/documentations/DocListPage'
import type { DocFormConfig } from '@/config/doc-forms'
import FsoPerformanceTab from './FsoPerformanceTab'
import type { PerfScheme } from './performance'

const TABS = [
  { key: 'records', label: 'Records', icon: ListChecks },
  { key: 'performance', label: 'Performance', icon: Gauge },
] as const

interface Props {
  config: DocFormConfig
  scheme: PerfScheme
  columnValue?: (col: string, r: Record<string, any>) => string | undefined
}

/**
 * A yearly scored form's list page, in two views:
 *  - Records: the yearly records, as on every documentation form.
 *  - Performance: quarterly performance scores and trends.
 * The tab is kept in ?tab= so a refresh or a shared link opens the same view.
 * Used by Food Safety Objectives and Food Safety Culture Evaluation.
 */
function PerfList({ config, scheme, columnValue }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const tab = params.get('tab') === 'performance' ? 'performance' : 'records'

  const subNav = (
    <div className="surface-card p-1.5 mb-4 inline-flex gap-1" role="tablist" aria-label={`${scheme.label} views`}>
      {TABS.map(({ key, label, icon: Icon }) => {
        const on = tab === key
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => router.replace(key === 'records' ? pathname : `${pathname}?tab=${key}`, { scroll: false })}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${on ? 'bg-brand-500 text-white shadow-sm' : 'text-ink-500 hover:bg-cream-100'}`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        )
      })}
    </div>
  )

  return (
    <DocListPage
      config={config}
      columnValue={columnValue}
      subNav={subNav}
      altBody={tab === 'performance' ? <FsoPerformanceTab scheme={scheme} /> : undefined}
    />
  )
}

export default function PerfListPage(props: Props) {
  return (
    <Suspense fallback={null}>
      <PerfList {...props} />
    </Suspense>
  )
}
