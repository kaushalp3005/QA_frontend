'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { isJaipurSection, jaipurDocNumbers, jaipurSelected } from '@/lib/jaipurDocNo'

/**
 * While Jaipur is selected, shows Jaipur's document numbers in place of W202's
 * on every page of the sections Jaipur has its own copy of (see
 * lib/jaipurDocNo.ts for the rule and why it is applied here). Watches the page
 * for anything rendered later — loaded records, print and PDF layouts — so
 * what is printed or downloaded carries Jaipur's numbers as well.
 *
 * Only text is changed, never form inputs or editable areas. Mounted once in
 * app/layout.tsx.
 */
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'NOSCRIPT'])

function rewrite(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) {
    rewriteText(root as Text)
    return
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) rewriteText(node as Text)
}

function rewriteText(node: Text): void {
  const text = node.nodeValue
  if (!text || !text.includes('CFPL')) return
  const parent = node.parentElement
  if (!parent || SKIP.has(parent.tagName) || parent.isContentEditable) return
  const next = jaipurDocNumbers(text)
  // Only write a change: the rule is idempotent, so the observer's own edits
  // come back unchanged and cannot loop.
  if (next !== text) node.nodeValue = next
}

export default function JaipurDocNumbers() {
  const pathname = usePathname()

  useEffect(() => {
    if (!jaipurSelected() || !isJaipurSection(pathname)) return
    rewrite(document.body)
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') rewrite(m.target)
        else m.addedNodes.forEach(rewrite)
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true })
    return () => observer.disconnect()
  }, [pathname])

  return null
}
