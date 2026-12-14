'use client'

import { Languages } from 'lucide-react'
import clsx from 'clsx'
import { MT_LANGS, useMtLang, type MtLang } from './index'

/** Compact language picker for the maintenance top bar (English / हिन्दी / मराठी). */
export default function LanguageSwitcher({ className }: { className?: string }) {
  const { lang, setLang, t } = useMtLang()
  return (
    <label
      className={clsx(
        'relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white pl-2.5 pr-1 text-sm text-zinc-700',
        'hover:border-factory-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
        className,
      )}
      title={t('Language')}
    >
      <Languages className="h-4 w-4 shrink-0 text-factory-600" aria-hidden />
      <span className="sr-only">{t('Language')}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as MtLang)}
        className="h-full cursor-pointer appearance-none bg-transparent pr-5 text-sm font-semibold focus:outline-none"
        aria-label={t('Language')}
      >
        {MT_LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.native}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-zinc-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
      </svg>
    </label>
  )
}
