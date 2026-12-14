'use client'

import { FileText } from 'lucide-react'
import { TRACE_DOCS, readDocReview } from '@/components/forms/DocumentsReviewChecklist'
import { fileNameFromUrl, isPdfUrl } from '@/lib/api/traceabilityDocs'
import { Badge, Empty } from './viewParts'

/**
 * Read-only Documents Review Checklist — the `documents_review` jsonb of the
 * Traceability Report and the Mock Recall. Each document's Yes/No answer as a
 * badge, with its photos as thumbnails and PDFs as file tiles (both open full
 * size in a new tab). The generic renderer dumped the attachment URLs as JSON.
 */
export default function DocumentsReviewView({ value }: { value: unknown }) {
  const review = readDocReview(value)
  const known = TRACE_DOCS.filter((d) => review[d])
  // Documents filed under a name that is no longer on the format still show.
  const extra = Object.keys(review).filter((d) => !TRACE_DOCS.includes(d))
  const docs = [...known, ...extra]

  if (docs.length === 0) return <Empty>No documents reviewed.</Empty>

  const yes = docs.filter((d) => review[d].status === 'Yes').length
  const no = docs.filter((d) => review[d].status === 'No').length
  const files = docs.reduce((n, d) => n + review[d].images.length, 0)

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        {docs.length} document{docs.length === 1 ? '' : 's'} · <span className="text-green-700">{yes} yes</span> ·{' '}
        <span className="text-red-700">{no} no</span>
        {files > 0 && ` · ${files} attachment${files === 1 ? '' : 's'}`}
      </p>
      <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
        {docs.map((doc, i) => {
          const entry = review[doc]
          return (
            <li key={doc} className="px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-sm text-gray-800">
                  <span className="mr-1.5 text-xs text-gray-400">{i + 1}.</span>
                  {doc}
                </p>
                <div className="shrink-0">
                  <Badge value={entry.status} />
                </div>
              </div>
              {entry.images.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {entry.images.map((url) =>
                    isPdfUrl(url) ? (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={fileNameFromUrl(url)}
                        className="flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-md border border-gray-200 bg-red-50 px-1 text-red-600 hover:bg-red-100"
                      >
                        <FileText className="h-4 w-4" />
                        <span className="text-[9px] font-semibold leading-none">PDF</span>
                        <span className="w-full truncate text-center text-[8px] leading-none text-gray-500">
                          {fileNameFromUrl(url)}
                        </span>
                      </a>
                    ) : (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer" title="Open full size">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={doc} className="h-14 w-14 rounded-md border border-gray-200 object-cover" />
                      </a>
                    ),
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
