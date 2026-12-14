'use client'

/**
 * Language switch for the Maintenance System (/maintenance only): English, Hindi, Marathi.
 *
 * Keyed by the ENGLISH text itself, so wrapping a string is all a screen needs:
 *
 *     const t = useT()
 *     <h2>{t('Open breakdowns')}</h2>
 *     t('{count} machines running', { count: 4 })
 *     <T>Save</T>                       // same thing as a component
 *
 * Text with no translation yet is shown in English, never blank. Lookups also
 * match case-insensitively, so "OPEN" (a status code) finds the "Open" entry.
 * Only UI text belongs in the dictionaries — never data from the server
 * (machine names, part numbers, people, remarks).
 *
 * Translations live in ./dict/<area>.ts, one file per area of the app.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import common from './dict/common'
import machines from './dict/machines'
import pm from './dict/pm'
import qc from './dict/qc'
import ops from './dict/ops'
import { setFormatLang } from '../format'

export type MtLang = 'en' | 'hi' | 'mr'
export type DictPart = Partial<Record<Exclude<MtLang, 'en'>, Record<string, string>>>

export const MT_LANGS: Array<{ code: MtLang; label: string; native: string }> = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
]

const STORAGE_KEY = 'mt_lang'
const PARTS: DictPart[] = [common, machines, pm, qc, ops]

function build(lang: Exclude<MtLang, 'en'>) {
  const exact: Record<string, string> = {}
  for (const p of PARTS) Object.assign(exact, p[lang] ?? {})
  const loose: Record<string, string> = {}
  for (const [k, v] of Object.entries(exact)) loose[k.trim().toLowerCase()] = v
  return { exact, loose }
}

const DICTS = { hi: build('hi'), mr: build('mr') }

export type TFunc = (text: string, vars?: Record<string, string | number>) => string

function interpolate(s: string, vars?: Record<string, string | number>) {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
}

export function translate(lang: MtLang, text: string, vars?: Record<string, string | number>): string {
  if (lang === 'en' || !text) return interpolate(text, vars)
  const d = DICTS[lang]
  const hit = d.exact[text] ?? d.loose[text.trim().toLowerCase()]
  return interpolate(hit ?? text, vars)
}

interface Ctx {
  lang: MtLang
  setLang: (l: MtLang) => void
  t: TFunc
}

const LangContext = createContext<Ctx>({
  lang: 'en',
  setLang: () => {},
  t: (text, vars) => interpolate(text, vars),
})

export function MtLanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<MtLang>('en')
  // Dates / "5m ago" from lib/maintenance/format follow the chosen language. Set during
  // render so children formatting in this same render already use it.
  setFormatLang(lang)
  useEffect(() => () => setFormatLang('en'), [])

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as MtLang | null
    if (saved && MT_LANGS.some((l) => l.code === saved)) setLangState(saved)
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue && MT_LANGS.some((l) => l.code === e.newValue)) setLangState(e.newValue as MtLang)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Devanagari needs the right lang attribute for fonts / screen readers; restore on leaving /maintenance.
  useEffect(() => {
    const el = document.documentElement
    const before = el.lang
    el.lang = lang
    return () => {
      el.lang = before || 'en'
    }
  }, [lang])

  const setLang = useCallback((l: MtLang) => {
    setLangState(l)
    window.localStorage.setItem(STORAGE_KEY, l)
  }, [])

  const t = useCallback<TFunc>((text, vars) => translate(lang, text, vars), [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

/** The translate function for the current language. */
export function useT(): TFunc {
  return useContext(LangContext).t
}

export function useMtLang() {
  return useContext(LangContext)
}

/** Translate a node only when it is plain text; anything else passes through unchanged. */
export function useTr() {
  const t = useT()
  return useCallback((node: ReactNode): ReactNode => (typeof node === 'string' ? t(node) : node), [t])
}

/** <T>Save</T>, <T vars={{ n: 3 }}>{'{n} items'}</T> */
export function T({ children, vars }: { children: string; vars?: Record<string, string | number> }) {
  const t = useT()
  return <>{t(children, vars)}</>
}
