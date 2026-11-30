'use client'
import DocListPage from '@/components/documentations/DocListPage'
import AttendanceExpandedPanel from '@/components/training/AttendanceExpandedPanel'
import { toPercent } from '@/components/training/FormShell'
import { DOC_FORMS } from '@/config/doc-forms'

/**
 * The sheet's average of one /5 score column across its attendees, as a
 * percentage of 5 — an average of 3 shows as "60%". Attendees with no score
 * yet are left out (a 0 is a real score and counts); "" when nobody has one,
 * which is normal for effectiveness until the 15/30-day check is done.
 */
function averagePercent(attendees: unknown, field: 'evaluation_scoring' | 'effectiveness_scoring'): string {
  if (!Array.isArray(attendees)) return ''
  const scores = attendees
    .map((a) => a?.[field])
    .filter((v) => v !== null && v !== undefined && String(v).trim() !== '')
    .map((v) => parseFloat(String(v)))
    .filter((n) => Number.isFinite(n))
  if (scores.length === 0) return ''
  const avg = scores.reduce((sum, n) => sum + n, 0) / scores.length
  return `${toPercent(avg)}%`
}

// The list endpoint returns each record in full, attendees included, so these
// two columns are computed here rather than stored.
function columnValue(column: string, record: Record<string, any>): string | undefined {
  if (column === 'evaluation_pct') return averagePercent(record.attendees, 'evaluation_scoring')
  if (column === 'effectiveness_pct') return averagePercent(record.attendees, 'effectiveness_scoring')
  return undefined
}

export default function Page() {
  return (
    <DocListPage
      config={DOC_FORMS['training-attendance']}
      columnValue={columnValue}
      renderExpanded={(record) => <AttendanceExpandedPanel record={record} />}
    />
  )
}
