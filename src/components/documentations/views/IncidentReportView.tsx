'use client'
import { RowsTable, pick, type Col, type Row } from './viewKit'

/**
 * Food Safety Incident Report — `rows`: one line per incident (or month with
 * "no incident"). A185 saved some rows under shorter keys (nature / cause /
 * filled_by), so each column reads both.
 */
const COLS: Col[] = [
  { key: 'date_of_incident', label: 'Date', kind: 'date', title: true },
  { key: 'nature_of_incident', label: 'Nature of incident', kind: 'long', get: (r) => pick(r, 'nature_of_incident', 'nature') },
  { key: 'cause_of_incident', label: 'Cause', kind: 'long', get: (r) => pick(r, 'cause_of_incident', 'cause') },
  { key: 'person_attending', label: 'Person attending' },
  { key: 'preventive_measures', label: 'Preventive measures', kind: 'long' },
  { key: 'person_filling_form', label: 'Filled by', get: (r) => pick(r, 'person_filling_form', 'filled_by') },
  { key: 'status', label: 'Status', kind: 'status', center: true },
]

export default function IncidentReportView({ record }: { record: Row }) {
  const rows: Row[] = Array.isArray(record?.rows) ? record.rows : []
  return <RowsTable rows={rows} cols={COLS} warehouse={record?.warehouse} cardsBelow="md" />
}
