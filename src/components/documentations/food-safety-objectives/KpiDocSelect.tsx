'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'
import { KPI_OPTIONS, kpiLabel } from './fso'

interface Props {
  value: string[]
  onChange: (next: string[]) => void
}

/** Multi-select dropdown of documentation pages for "KPI / Tracking Method". */
export default function KpiDocSelect({ value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const out = new Map<string, typeof KPI_OPTIONS>()
    for (const o of KPI_OPTIONS) {
      if (needle && !o.label.toLowerCase().includes(needle)) continue
      out.set(o.group, [...(out.get(o.group) ?? []), o])
    }
    return [...out.entries()]
  }, [q])

  const toggle = (href: string) =>
    onChange(value.includes(href) ? value.filter((v) => v !== href) : [...value, href])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="input-base w-full min-h-[42px] flex items-center gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="flex-1 flex flex-wrap gap-1.5">
          {value.length === 0 && <span className="text-ink-300">Select documentation…</span>}
          {value.map((href) => (
            <span
              key={href}
              className="inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold pl-2.5 pr-1 py-0.5"
            >
              {kpiLabel(href)}
              <span
                role="button"
                tabIndex={0}
                aria-label={`Remove ${kpiLabel(href)}`}
                onClick={(e) => { e.stopPropagation(); toggle(href) }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(href) } }}
                className="rounded-full p-0.5 hover:bg-brand-100"
              >
                <X className="w-3 h-3" />
              </span>
            </span>
          ))}
        </span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-lg border border-cream-300 bg-white shadow-lg">
          <div className="p-2 border-b border-cream-300">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-300" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search documentation"
                className="input-base !pl-8 !py-1.5 text-sm"
              />
            </div>
          </div>
          <ul role="listbox" aria-multiselectable className="max-h-72 overflow-y-auto py-1">
            {groups.length === 0 && <li className="px-3 py-2 text-sm text-ink-400">No match</li>}
            {groups.map(([group, opts]) => (
              <li key={group}>
                <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wide text-ink-300">{group}</div>
                <ul>
                  {opts.map((o) => {
                    const on = value.includes(o.href)
                    return (
                      <li key={o.href}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={on}
                          onClick={() => toggle(o.href)}
                          className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-cream-100 ${on ? 'text-brand-700 font-semibold' : 'text-ink-600'}`}
                        >
                          <span className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${on ? 'bg-brand-500 border-brand-500 text-white' : 'border-cream-300'}`}>
                            {on && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                          {o.label}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
