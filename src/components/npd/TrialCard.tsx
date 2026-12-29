import type { ReactNode } from 'react'
import { CheckCircle2 } from 'lucide-react'

export function FinalisedBadge({ children = 'Finalised' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-100 px-2.5 py-0.5 text-xs font-semibold text-success-700">
      <CheckCircle2 size={13} /> {children}
    </span>
  )
}

/** One trial: its name, its buttons and its ingredients. Green when finalised. */
export default function TrialCard({
  name,
  finalised,
  actions,
  children,
}: {
  name: string
  finalised: boolean
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      aria-label={name}
      className={`rounded-2xl border-2 bg-cream-50 p-3 shadow-card sm:p-4 ${finalised ? 'border-success-500' : 'border-cream-300'}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900 dark:text-white">
          {name} {finalised && <FinalisedBadge />}
        </h3>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}
