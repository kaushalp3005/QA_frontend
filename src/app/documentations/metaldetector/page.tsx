'use client'

import { formatPlant } from '@/lib/warehouseAccess'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { ArrowLeft, Plus, Calendar, Clock, User, Package, Check, Eye, X, Printer, Edit2, Save, Loader2, Trash2, PlayCircle, Download, Search } from 'lucide-react'
import WarehouseSelector, { getStoredWarehouse, WarehouseCode } from '@/components/ui/WarehouseSelector'
import SignatureCell from '@/components/ui/SignatureCell'
import SignaturePicker from '@/components/ui/SignaturePicker'
import { CHECKED_BY_OPTIONS, QC_VERIFIED_BY_OPTIONS, filterSignaturesByWarehouse } from '@/lib/signatures'
import { detectorsForWarehouse, findDetector, mdDocLayout, stopCheckLabel, type MdDocLayout } from '@/lib/metalDetectors'
import RecordsPagination, { pageCount, pageSlice } from '@/components/documentations/RecordsPagination'
import MetalDetectorEditRows from '@/components/metaldetector/MetalDetectorEditRows'
import { isDocAdmin, isDocAdminFor, ADMIN_EMAIL } from '@/lib/api/documentations'

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'

// Convert 24hr time (HH:MM) to 12hr format (hh:mm AM/PM)
const to12Hour = (time24: string): string => {
  if (!time24) return ''
  const [h, m] = time24.split(':').map(Number)
  const period = h >= 12 ? 'PM' : 'AM'
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${hour12}:${m.toString().padStart(2, '0')} ${period}`
}

// Convert 12hr time (hh:mm AM/PM) to 24hr format (HH:MM)
const to24Hour = (hour: number, minute: number, period: string): string => {
  let h = hour
  if (period === 'AM' && h === 12) h = 0
  else if (period === 'PM' && h !== 12) h += 12
  return `${h.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
}

// Sort entries chronologically by entry_date then entry_time (24h, lexicographic-safe).
// Falls back to id if either field is missing, so re-saved rows keep a stable order.
const sortEntriesByTime = <T extends { entry_date?: string; entry_time?: string; id?: number }>(entries: T[] | undefined): T[] => {
  if (!Array.isArray(entries)) return []
  return [...entries].sort((a, b) => {
    const ad = (a.entry_date || '') + ' ' + (a.entry_time || '')
    const bd = (b.entry_date || '') + ' ' + (b.entry_time || '')
    if (ad !== bd) return ad.localeCompare(bd)
    return (a.id ?? 0) - (b.id ?? 0)
  })
}

// Apply the sort to the entries array of a fetched record, returning a new record.
const withSortedEntries = <R extends { entries?: any[] }>(record: R): R => {
  if (!record || !Array.isArray(record.entries)) return record
  return { ...record, entries: sortEntriesByTime(record.entries) }
}

// Parse 24hr time string into 12hr components
const parse12Hour = (time24: string): { hour: number; minute: number; period: string } => {
  if (!time24) return { hour: 12, minute: 0, period: 'AM' }
  const [h, m] = time24.split(':').map(Number)
  return { hour: h === 0 ? 12 : h > 12 ? h - 12 : h, minute: m, period: h >= 12 ? 'PM' : 'AM' }
}

interface MetalDetectorRecord {
  id: number
  batch_id: string
  entry_date: string
  entry_time: string
  identification_no: string
  location: string | null
  customer_name: string | null
  batch_lot_no: string | null
  calibrated_by: string
  verified_by: string
  status: string | null
  remarks: string | null
  entry_count: number
  created_at: string
  updated_at: string
  /** Every floor that has an entry in this record (a day's record spans floors). */
  locations?: string[]
}

interface MDEntry {
  id: number
  record_id: number
  entry_date: string
  entry_time: string
  identification_no: string
  location: string | null
  machine_details: string | null
  customer_name: string | null
  product_name: string | null
  batch_lot_no: string | null
  sensitivity_fe: string | null
  sensitivity_fe_checked: boolean
  sensitivity_nfe: string | null
  sensitivity_nfe_checked: boolean
  sensitivity_ss: string | null
  sensitivity_ss_checked: boolean
  corrective_action_on_detector: string | null
  corrective_action_on_product: string | null
  stop_system_functional?: string | null
  calibrated_by: string
  verified_by: string
  remarks: string | null
}

interface MDRecordWithEntries extends MetalDetectorRecord {
  entries: MDEntry[]
}

export default function MetalDetectorPage() {
  const router = useRouter()
  const [records, setRecords] = useState<MetalDetectorRecord[]>([])
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [floor, setFloor] = useState('')
  const [warehouse, setWarehouse] = useState<WarehouseCode>('A185')
  const [viewRecord, setViewRecord] = useState<MDRecordWithEntries | null>(null)
  const [viewLoading, setViewLoading] = useState(false)
  const [printRecord, setPrintRecord] = useState<MDRecordWithEntries | null>(null)
  const [printLoading, setPrintLoading] = useState(false)
  const [downloadRecord, setDownloadRecord] = useState<MDRecordWithEntries | null>(null)
  const [downloadingId, setDownloadingId] = useState<number | null>(null)
  const [editRecord, setEditRecord] = useState<MDRecordWithEntries | null>(null)
  const [editLoading, setEditLoading] = useState(false)
  const [editSaving, setEditSaving] = useState(false)
  const [editFormData, setEditFormData] = useState<{
    entry_date: string
    entry_time: string
    identification_no: string
    location: string
    customer_name: string
    batch_lot_no: string
    calibrated_by: string
    verified_by: string
    remarks: string
    entries: {
      entry_date: string
      entry_time: string
      identification_no: string
      location: string
      customer_name: string
      product_name: string
      batch_lot_no: string
      sensitivity_fe: string
      sensitivity_nfe: string
      sensitivity_ss: string
      sensitivity_fe_checked: boolean
      sensitivity_nfe_checked: boolean
      sensitivity_ss_checked: boolean
      corrective_action_on_detector: string
      corrective_action_on_product: string
      stop_system_functional: string
      calibrated_by: string
      verified_by: string
      remarks: string
    }[]
  } | null>(null)

  // Edit is open to the full admin and to a warehouse-scoped admin while their
  // own plant is selected — this page shows one warehouse at a time, so the
  // page-level check covers every row on screen. Deleting a record and all of
  // its entries stays with the full admin only.
  const [canEdit, setCanEdit] = useState(false)
  const [canDelete, setCanDelete] = useState(false)

  useEffect(() => {
    setCanEdit(isDocAdminFor(warehouse))
    setCanDelete(isDocAdmin())
  }, [warehouse])

  const getAuthHeaders = (): Record<string, string> => {
    const token = localStorage.getItem('access_token')
    if (token) {
      return { Authorization: `Bearer ${token}` }
    }
    return {}
  }

  const fetchRecords = async (wh: WarehouseCode = warehouse) => {
    try {
      setLoading(true)
      const apiUrl = `${API_BASE}/metaldetector/?warehouse=${wh}`
      const response = await fetch(apiUrl)
      if (response.ok) {
        const data = await response.json()
        setRecords(data.records || [])
      } else {
        console.error('Failed to fetch records:', response.status)
      }
    } catch (error) {
      console.error('Error fetching records:', error)
    } finally {
      setLoading(false)
    }
  }

  // Load initial warehouse + subscribe to global changes
  useEffect(() => {
    const initial = getStoredWarehouse()
    setWarehouse(initial)
    fetchRecords(initial)

    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.warehouse) {
        setWarehouse(detail.warehouse)
        fetchRecords(detail.warehouse)
      }
    }
    window.addEventListener('warehouseChanged', handler)
    return () => window.removeEventListener('warehouseChanged', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAddEntry = () => {
    router.push('/documentations/metaldetector/entry')
  }

  const handleViewDetails = async (recordId: number) => {
    setViewLoading(true)
    setViewRecord(null)
    try {
      const response = await fetch(`${API_BASE}/metaldetector/${recordId}?warehouse=${warehouse}`)
      if (response.ok) {
        const data = await response.json()
        setViewRecord(withSortedEntries(data))
      } else {
        alert('Failed to fetch record details.')
      }
    } catch (error) {
      console.error('Error fetching record details:', error)
      alert('Error fetching record details.')
    } finally {
      setViewLoading(false)
    }
  }

  const handlePrintRecord = async (recordId: number) => {
    setPrintLoading(true)
    setPrintRecord(null)
    try {
      const response = await fetch(`${API_BASE}/metaldetector/${recordId}?warehouse=${warehouse}`)
      if (response.ok) {
        const data = await response.json()
        setPrintRecord(withSortedEntries(data))
      } else {
        alert('Failed to fetch record details for print.')
      }
    } catch (error) {
      console.error('Error fetching record for print:', error)
      alert('Error fetching record for print.')
    } finally {
      setPrintLoading(false)
    }
  }

  // Auto-fire the browser print dialog as soon as the print content has mounted,
  // then dismiss the overlay once the dialog closes.
  useEffect(() => {
    if (!printRecord) return
    const t = setTimeout(() => {
      window.print()
      setPrintRecord(null)
    }, 100)
    return () => clearTimeout(t)
  }, [printRecord])

  const handleDownloadPdf = async (recordId: number) => {
    if (downloadingId) return
    setDownloadingId(recordId)
    try {
      const response = await fetch(`${API_BASE}/metaldetector/${recordId}?warehouse=${warehouse}`)
      if (!response.ok) {
        alert('Failed to fetch record for download.')
        return
      }
      const data = await response.json()
      setDownloadRecord(withSortedEntries(data))
    } catch (error) {
      console.error('Error fetching record for download:', error)
      alert('Error fetching record for download.')
      setDownloadingId(null)
    }
  }

  // Once the download overlay content is in the DOM, capture it with html2pdf
  // and trigger a file download, then clean up.
  useEffect(() => {
    if (!downloadRecord) return
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        const node = document.querySelector('.download-content') as HTMLElement | null
        if (!node) {
          setDownloadRecord(null)
          setDownloadingId(null)
          return
        }
        const html2pdf = (await import('html2pdf.js')).default
        const filename = `MetalDetector-${downloadRecord.batch_id || downloadRecord.id}.pdf`
        await html2pdf()
          .set({
            margin: [6, 6, 6, 6],
            filename,
            image: { type: 'jpeg', quality: 0.95 },
            html2canvas: { scale: 2, useCORS: true, letterRendering: true },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
          } as any)
          .from(node)
          .save()
      } catch (e) {
        console.error('PDF generation failed:', e)
        if (!cancelled) alert('Failed to generate PDF.')
      } finally {
        if (!cancelled) {
          setDownloadRecord(null)
          setDownloadingId(null)
        }
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [downloadRecord])

  const getPrintRows = (entries: MDEntry[], minRows = 10) => {
    const rows: (MDEntry | null)[] = [...entries]
    while (rows.length < minRows) rows.push(null)
    return rows
  }

  // One printed sheet per detector and layout: a record with entries from both
  // before and after the format changed prints each part on its own format.
  const groupEntriesForPrint = (entries: MDEntry[]) => {
    const groups: { identificationNo: string; layout: MdDocLayout; entries: MDEntry[] }[] = []
    entries.forEach(entry => {
      const identificationNo = entry.identification_no || 'Unknown'
      const layout = mdDocLayout(identificationNo, entry.entry_date)
      const group = groups.find(g => g.identificationNo === identificationNo && g.layout === layout)
      if (group) group.entries.push(entry)
      else groups.push({ identificationNo, layout, entries: [entry] })
    })
    return groups
  }

  const handleDeleteRecord = async (recordId: number) => {
    if (!canDelete) {
      alert(`You are not authorized to delete records. Only ${ADMIN_EMAIL} can delete.`)
      return
    }
    if (!confirm('Are you sure you want to delete this record and all its entries?')) return

    try {
      const response = await fetch(`${API_BASE}/metaldetector/${recordId}?warehouse=${warehouse}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        setRecords(prev => prev.filter(record => record.id !== recordId))
      } else {
        const data = await response.json().catch(() => ({}))
        alert(data.detail || 'Failed to delete record.')
      }
    } catch (error) {
      console.error('Error deleting record:', error)
      alert('Error deleting record.')
    }
  }

  const handleEditRecord = async (recordId: number) => {
    if (!canEdit) {
      alert(`You are not authorized to edit ${warehouse} records.`)
      return
    }
    setEditLoading(true)
    setEditRecord(null)
    setEditFormData(null)
    try {
      const response = await fetch(`${API_BASE}/metaldetector/${recordId}?warehouse=${warehouse}`)
      if (response.ok) {
        const raw: MDRecordWithEntries = await response.json()
        const data = withSortedEntries(raw)
        setEditRecord(data)
        setEditFormData({
          entry_date: data.entry_date || '',
          entry_time: data.entry_time || '',
          identification_no: data.identification_no || '',
          location: data.location || '',
          customer_name: data.customer_name || '',
          batch_lot_no: data.batch_lot_no || '',
          calibrated_by: data.calibrated_by || '',
          verified_by: data.verified_by || '',
          remarks: data.remarks || '',
          entries: data.entries.map(e => ({
            entry_date: e.entry_date || '',
            entry_time: e.entry_time || '',
            identification_no: e.identification_no || '',
            location: e.location || '',
            customer_name: e.customer_name || '',
            product_name: e.product_name || '',
            batch_lot_no: e.batch_lot_no || '',
            sensitivity_fe: e.sensitivity_fe || '',
            sensitivity_nfe: e.sensitivity_nfe || '',
            sensitivity_ss: e.sensitivity_ss || '',
            sensitivity_fe_checked: e.sensitivity_fe_checked,
            sensitivity_nfe_checked: e.sensitivity_nfe_checked,
            sensitivity_ss_checked: e.sensitivity_ss_checked,
            corrective_action_on_detector: e.corrective_action_on_detector || '',
            corrective_action_on_product: e.corrective_action_on_product || '',
            stop_system_functional: e.stop_system_functional || '',
            calibrated_by: e.calibrated_by || '',
            verified_by: e.verified_by || '',
            remarks: e.remarks || '',
          })),
        })
      } else {
        alert('Failed to fetch record details for editing.')
      }
    } catch (error) {
      console.error('Error fetching record for edit:', error)
      alert('Error fetching record for editing.')
    } finally {
      setEditLoading(false)
    }
  }

  // Changing the sheet's detector cascades its Location + Fe/NFe/SS specs to every row.
  const applyEditDetector = (identificationNo: string) => {
    const det = findDetector(identificationNo, warehouse)
    setEditFormData(prev => {
      if (!prev) return prev
      const location = det?.location ?? prev.location
      return {
        ...prev,
        identification_no: identificationNo,
        location,
        entries: prev.entries.map(en => ({
          ...en,
          identification_no: identificationNo,
          location,
          sensitivity_fe: det?.sensitivityFE ?? en.sensitivity_fe,
          sensitivity_nfe: det?.sensitivityNFE ?? en.sensitivity_nfe,
          sensitivity_ss: det?.sensitivitySS ?? en.sensitivity_ss,
        })),
      }
    })
  }

  const handleAddEditRow = () => {
    setEditFormData(prev => {
      if (!prev) return prev
      const det = findDetector(prev.identification_no, warehouse)
      return {
        ...prev,
        entries: [
          ...prev.entries,
          {
            entry_date: prev.entry_date || '',
            entry_time: prev.entry_time || '',
            identification_no: prev.identification_no || '',
            location: prev.location || '',
            customer_name: prev.customer_name || '',
            product_name: '',
            batch_lot_no: prev.batch_lot_no || '',
            sensitivity_fe: det?.sensitivityFE || '',
            sensitivity_nfe: det?.sensitivityNFE || '',
            sensitivity_ss: det?.sensitivitySS || '',
            sensitivity_fe_checked: true,
            sensitivity_nfe_checked: true,
            sensitivity_ss_checked: true,
            corrective_action_on_detector: '',
            corrective_action_on_product: '',
            stop_system_functional: stopCheckLabel(prev.identification_no) ? 'Yes' : '',
            calibrated_by: prev.calibrated_by || '',
            verified_by: prev.verified_by || '',
            remarks: '',
          },
        ],
      }
    })
  }

  const handleRemoveEditRow = (index: number) => {
    setEditFormData(prev => {
      if (!prev) return prev
      if (prev.entries.length <= 1) return prev
      return { ...prev, entries: prev.entries.filter((_, i) => i !== index) }
    })
  }

  const handleSaveEdit = async () => {
    if (!editRecord || !editFormData) return
    setEditSaving(true)
    try {
      // Per-row editing: keep the record-level summary in sync with the first entry.
      const first = editFormData.entries[0]
      const payload = {
        ...editFormData,
        entry_date: first?.entry_date || editFormData.entry_date,
        entry_time: first?.entry_time || editFormData.entry_time,
        identification_no: first?.identification_no || editFormData.identification_no,
        location: first?.location || editFormData.location,
        customer_name: first?.customer_name || editFormData.customer_name,
        batch_lot_no: first?.batch_lot_no || editFormData.batch_lot_no,
        calibrated_by: first?.calibrated_by || editFormData.calibrated_by,
        verified_by: first?.verified_by || editFormData.verified_by,
      }
      const response = await fetch(`${API_BASE}/metaldetector/${editRecord.id}?warehouse=${warehouse}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      })
      if (response.ok) {
        alert('Record updated successfully!')
        setEditRecord(null)
        setEditFormData(null)
        fetchRecords()
      } else {
        const data = await response.json().catch(() => ({}))
        alert(data.detail || 'Failed to update record.')
      }
    } catch (error) {
      console.error('Error updating record:', error)
      alert('Error updating record.')
    } finally {
      setEditSaving(false)
    }
  }


  const todayStr = new Date().toISOString().split('T')[0]

  // Floors of a record. Older API responses only carry the first entry's location.
  const recordFloors = (r: MetalDetectorRecord): string[] =>
    r.locations && r.locations.length > 0 ? r.locations : r.location ? [r.location] : []
  const floorKey = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ')

  // Floor options: this warehouse's detectors first, then any other location
  // found in the records (older or misspelt ones), each listed once.
  const floorOptions = (() => {
    const seen = new Map<string, string>()
    detectorsForWarehouse(warehouse).forEach((d) => {
      if (!seen.has(floorKey(d.location))) seen.set(floorKey(d.location), d.location)
    })
    records.forEach((r) => recordFloors(r).forEach((l) => {
      if (l.trim() && !seen.has(floorKey(l))) seen.set(floorKey(l), l.trim())
    }))
    return Array.from(seen.values())
  })()

  // Date range and floor narrow the list first; the search then runs on what is left.
  // entry_date is always zero-padded YYYY-MM-DD, so string comparison is date order.
  const rangedRecords = records.filter((r) =>
    (!fromDate || r.entry_date >= fromDate) &&
    (!toDate || r.entry_date <= toDate) &&
    (!floor || recordFloors(r).some((l) => floorKey(l) === floorKey(floor)))
  )
  const hasFilters = !!(fromDate || toDate || floor)
  const clearFilters = () => { setFromDate(''); setToDate(''); setFloor(''); setSearch('') }

  // Filter the records table by a free-text query across the visible columns.
  const query = search.trim().toLowerCase()
  const filteredRecords = query
    ? rangedRecords.filter((r) =>
        [
          r.entry_date,
          r.entry_time,
          to12Hour(r.entry_time),
          r.identification_no,
          r.location,
          ...recordFloors(r),
          r.customer_name,
          r.batch_lot_no,
          r.verified_by,
          r.calibrated_by,
          r.status,
          r.batch_id,
        ].some((v) => (v ?? '').toString().toLowerCase().includes(query))
      )
    : rangedRecords

  // Search spans every record, not just the page on screen, so the page number
  // has to come back to 1 — page 4 of an unfiltered list is usually past the
  // end of a filtered one. A warehouse switch replaces the whole set, so it
  // starts from the top too.
  useEffect(() => { setPage(1) }, [search, warehouse, fromDate, toDate, floor])
  // Floors differ per warehouse, so a floor picked in one is meaningless in the other.
  useEffect(() => { setFloor('') }, [warehouse])

  const totalPages = pageCount(filteredRecords.length)
  // Guard against a page left stranded past the end when the list shrinks —
  // a delete, a warehouse switch, or a search typed while on a later page.
  const safePage = Math.min(page, totalPages)
  const visibleRecords = pageSlice(filteredRecords, safePage)

  // Shared by the table rows and the phone cards.
  const renderStatus = (record: MetalDetectorRecord) => (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
      record.status === 'passed'
        ? 'bg-green-100 text-green-800'
        : record.status === 'pending'
        ? 'bg-orange-100 text-orange-800'
        : 'bg-yellow-100 text-yellow-800'
    }`}>
      {record.status === 'pending' ? (
        <>
          <Clock className="h-3 w-3 mr-1 text-orange-600" />
          Pending
        </>
      ) : (
        <>
          <Check className={`h-3 w-3 mr-1 ${record.status === 'passed' ? 'text-green-600' : 'text-yellow-600'}`} />
          {record.status === 'passed' ? 'Passed' : 'Review'}
        </>
      )}
    </span>
  )

  const renderActions = (record: MetalDetectorRecord) => (
    <div className="flex items-center justify-end gap-1.5">
      {record.status === 'pending' && (
        <button
          onClick={() => router.push(`/documentations/metaldetector/entry?resumeRecordId=${record.id}&warehouse=${warehouse}`)}
          className="action-btn-3d action-btn-orange shrink-0"
          title="Continue this pending record"
          aria-label="Continue"
        >
          <PlayCircle className="h-4 w-4" />
        </button>
      )}
      <button
        onClick={() => handleViewDetails(record.id)}
        className="action-btn-3d action-btn-blue shrink-0"
        title="View record details"
        aria-label="View"
      >
        <Eye className="h-4 w-4" />
      </button>
      {canEdit && (
        <button
          onClick={() => handleEditRecord(record.id)}
          className="action-btn-3d action-btn-amber shrink-0"
          title="Edit record (add/remove rows & save)"
          aria-label="Edit"
        >
          <Edit2 className="h-4 w-4" />
        </button>
      )}
      <button
        onClick={() => handlePrintRecord(record.id)}
        className="action-btn-3d action-btn-green shrink-0"
        title="Print record"
        aria-label="Print"
      >
        <Printer className="h-4 w-4" />
      </button>
      {canDelete && (
        <button
          onClick={() => handleDeleteRecord(record.id)}
          className="action-btn-3d action-btn-red shrink-0"
          title="Delete record"
          aria-label="Delete"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  )

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header with Back Button */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back to Documentations
          </button>
          <div className="flex items-center gap-3">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                formatPlant(warehouse) === 'W202' ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-700'
              }`}
            >
              Showing: {warehouse}
            </span>
            <WarehouseSelector />
          </div>
        </div>

        {/* Page Header */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-200">
          <div className="bg-gradient-to-r from-brand-500 to-brand-600 px-6 py-4 rounded-t-lg">
            <h3 className="text-2xl font-bold text-white">
              Metal Detector Monitoring
            </h3>
            <p className="text-brand-100 mt-1">
              CCP Calibration, Monitoring and Verification Records
            </p>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
                <div className="flex items-center">
                  <div className="p-2 bg-orange-100 rounded-lg">
                    <Clock className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="ml-4">
                    <h4 className="text-lg font-semibold text-orange-800">Pending Records</h4>
                    <p className="text-2xl font-bold text-orange-600">{records.filter(r => r.status === 'pending').length}</p>
                  </div>
                </div>
              </div>

              <div className="bg-brand-50 p-4 rounded-lg border border-brand-200">
                <div className="flex items-center">
                  <div className="p-2 bg-brand-100 rounded-lg">
                    <Package className="h-6 w-6 text-brand-600" />
                  </div>
                  <div className="ml-4">
                    <h4 className="text-lg font-semibold text-brand-800">Total Records</h4>
                    <p className="text-2xl font-bold text-brand-600">{records.length}</p>
                  </div>
                </div>
              </div>

              <div className="bg-cream-100 p-4 rounded-lg border border-cream-300">
                <div className="flex items-center">
                  <div className="p-2 bg-cream-200 rounded-lg">
                    <Calendar className="h-6 w-6 text-ink-500" />
                  </div>
                  <div className="ml-4">
                    <h4 className="text-lg font-semibold text-ink-600">Last Entry</h4>
                    <p className="text-sm text-ink-500">
                      {records.length > 0 ? `${records[0].entry_date} ${to12Hour(records[0].entry_time)}` : 'No entries'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Add Entry Button */}
            <div className="mb-6">
              <button
                onClick={handleAddEntry}
                className="w-full md:w-auto flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-brand-500 hover:bg-brand-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 transition-colors"
              >
                <Plus className="h-5 w-5 mr-2" />
                Add New Metal Detector Entry
              </button>
            </div>
          </div>
        </div>

        {/* Records Section */}
        <div className="bg-white rounded-lg shadow-lg border border-gray-200">
          <div className="bg-white px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <h3 className="text-xl font-bold text-gray-900">
                Recent Metal Detector Records
              </h3>
              <div className="flex items-center gap-3 flex-wrap">
                <label className="flex items-center gap-1.5 text-sm text-gray-600">
                  From
                  <input
                    type="date"
                    value={fromDate}
                    max={toDate || undefined}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="px-2 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-sm text-gray-600">
                  To
                  <input
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(e) => setToDate(e.target.value)}
                    className="px-2 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                  />
                </label>
                <select
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  aria-label="Filter by floor"
                  className="px-2 py-2 border border-gray-300 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                >
                  <option value="">All floors</option>
                  {floorOptions.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => { setFromDate(''); setToDate(''); setFloor('') }}
                    className="inline-flex items-center px-2 py-2 text-sm text-gray-600 hover:text-gray-900"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear filters
                  </button>
                )}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search records…"
                    className="pl-9 pr-8 py-2 w-64 max-w-full border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <span className="bg-brand-100 text-brand-800 text-sm font-medium px-3 py-1 rounded-full whitespace-nowrap">
                  {filteredRecords.length}{query || hasFilters ? ` of ${records.length}` : ''} Records
                </span>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-gray-500">Loading records...</p>
            </div>
          ) : filteredRecords.length > 0 ? (
            <div className="px-4 py-4">
              {/* Phones: one card per record, its buttons on their own row. */}
              <div className="space-y-3 md:hidden">
                {visibleRecords.map((record) => (
                  <div key={record.id} data-record className="rounded-lg border border-gray-200 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900">
                          {record.entry_date} <span className="font-normal text-gray-500">{to12Hour(record.entry_time)}</span>
                        </div>
                        <div className="mt-1 text-sm text-gray-900 break-words">{record.customer_name || '-'}</div>
                        <div className="text-xs text-gray-500 break-words">{record.batch_lot_no || '-'}</div>
                      </div>
                      <div className="shrink-0">{renderStatus(record)}</div>
                    </div>
                    <div className="mt-2 text-xs text-gray-700 break-words">
                      <span className="inline-flex items-center px-2 py-0.5 mr-1.5 rounded-full text-[11px] font-medium bg-brand-100 text-brand-800">
                        {record.identification_no}
                      </span>
                      {recordFloors(record).join(', ') || '-'} · {record.entry_count} {record.entry_count === 1 ? 'entry' : 'entries'}
                    </div>
                    <div className="mt-1 text-xs text-gray-500 break-words">Verified by {record.verified_by || '-'}</div>
                    <div className="mt-3 border-t border-gray-200 pt-3">{renderActions(record)}</div>
                  </div>
                ))}
              </div>

              {/* Tablets and up. Actions is sized for all five buttons and pinned
                  right, so it stays in view when a narrow screen scrolls the table. */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[900px] table-fixed divide-y divide-gray-200">
                  <colgroup>
                    <col className="w-[12%]" />
                    <col className="w-[10%]" />
                    <col className="w-[12%]" />
                    <col />
                    <col className="w-[6%]" />
                    <col className="w-[11%]" />
                    <col className="w-[12%]" />
                    <col className="w-[222px]" />
                  </colgroup>
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-2 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Date / Time</th>
                      <th className="px-2 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Detector</th>
                      <th className="px-2 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Floor</th>
                      <th className="px-2 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Customer / Lot</th>
                      <th className="px-2 py-3 text-center text-[11px] font-semibold text-gray-500 uppercase tracking-wider" title="Entries count">#</th>
                      <th className="px-2 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-2 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Verified By</th>
                      <th className="sticky right-0 bg-gray-50 px-2 py-3 text-right text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {visibleRecords.map((record) => (
                      <tr key={record.id} className="group hover:bg-gray-50">
                        <td className="px-2 py-3 align-middle">
                          <div className="text-sm font-medium text-gray-900 truncate">{record.entry_date}</div>
                          <div className="text-xs text-gray-500 truncate">{to12Hour(record.entry_time)}</div>
                        </td>
                        <td className="px-2 py-3 align-middle">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-brand-100 text-brand-800 truncate max-w-full" title={record.identification_no}>
                            {record.identification_no}
                          </span>
                        </td>
                        <td className="px-2 py-3 align-middle">
                          <span className="text-xs text-gray-700 truncate block" title={recordFloors(record).join(', ')}>{recordFloors(record).join(', ') || '-'}</span>
                        </td>
                        <td className="px-2 py-3 align-middle">
                          <div className="text-sm text-gray-900 truncate" title={record.customer_name || '-'}>{record.customer_name || '-'}</div>
                          <div className="text-xs text-gray-500 truncate" title={record.batch_lot_no || ''}>{record.batch_lot_no || '-'}</div>
                        </td>
                        <td className="px-2 py-3 align-middle text-center">
                          <span className="inline-flex items-center justify-center min-w-[24px] px-1.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700">{record.entry_count}</span>
                        </td>
                        <td className="px-2 py-3 align-middle">
                          {renderStatus(record)}
                        </td>
                        <td className="px-2 py-3 align-middle">
                          <span className="text-sm text-gray-900 truncate block" title={record.verified_by}>{record.verified_by}</span>
                        </td>
                        <td className="sticky right-0 bg-white px-2 py-3 align-middle text-right group-hover:bg-gray-50">
                          {renderActions(record)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <RecordsPagination
                page={safePage}
                totalPages={totalPages}
                total={filteredRecords.length}
                onPageChange={setPage}
              />
            </div>
          ) : records.length > 0 ? (
            <div className="px-6 py-12 text-center">
              <Search className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No matching records</h3>
              <p className="mt-1 text-sm text-gray-500">
                {query
                  ? <>No records match &ldquo;{search}&rdquo;{hasFilters ? ' with the selected dates / floor' : ''}. Try a different search.</>
                  : 'No records for the selected dates / floor.'}
              </p>
              <div className="mt-6">
                <button
                  onClick={clearFilters}
                  className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
                >
                  <X className="h-4 w-4 mr-2" />
                  Clear search & filters
                </button>
              </div>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <Package className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No records found</h3>
              <p className="mt-1 text-sm text-gray-500">
                Get started by adding your first metal detector calibration record.
              </p>
              <div className="mt-6">
                <button
                  onClick={handleAddEntry}
                  className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-brand-500 hover:bg-brand-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add First Entry
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* View Details Modal */}
      {(viewRecord || viewLoading) && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={() => setViewRecord(null)} />

            <div className="relative bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden z-10">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-brand-500 to-brand-600 px-6 py-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Record Details {viewRecord ? `- ${viewRecord.batch_id}` : ''}
                  </h3>
                  {viewRecord && (
                    <p className="text-brand-100 text-sm mt-0.5">
                      {viewRecord.entry_date} | Detector: {viewRecord.identification_no} | Customer: {viewRecord.customer_name || '-'}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {viewRecord && (
                    <button
                      onClick={() => handleDownloadPdf(viewRecord.id)}
                      disabled={downloadingId === viewRecord.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-white/15 hover:bg-white/25 rounded-md transition-colors disabled:opacity-60"
                      title="Download this record as PDF"
                    >
                      {downloadingId === viewRecord.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      <span>Download</span>
                    </button>
                  )}
                  <button
                    onClick={() => setViewRecord(null)}
                    className="text-white hover:text-brand-200 transition-colors"
                  >
                    <X className="h-6 w-6" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
                {viewLoading ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm text-gray-500">Loading record details...</p>
                  </div>
                ) : viewRecord && viewRecord.entries.length > 0 ? (
                  <div className="p-6">
                    {/* Summary Info */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-500 uppercase">Batch ID</p>
                        <p className="text-sm font-semibold text-gray-900">{viewRecord.batch_id}</p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-500 uppercase">Batch/Lot No</p>
                        <p className="text-sm font-semibold text-gray-900">{viewRecord.batch_lot_no || '-'}</p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-500 uppercase">Calibrated By</p>
                        <p className="text-sm font-semibold text-gray-900">{viewRecord.calibrated_by}</p>
                      </div>
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-500 uppercase">Verified By</p>
                        <p className="text-sm font-semibold text-gray-900">{viewRecord.verified_by}</p>
                      </div>
                    </div>

                    {/* Entries Table */}
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-md font-semibold text-gray-800">
                        Entries ({viewRecord.entries.length})
                      </h4>
                    </div>
                    <div className="overflow-x-auto border border-gray-200 rounded-lg">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">ID No</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Batch/Lot</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">FE</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">NFE</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">SS</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase" title="Conveyor Stop Mechanism / System Interlock Functional">Stop / Interlock</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">On Detector</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">On Product</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Calibrated</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Verified</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {viewRecord.entries.map((entry, index) => (
                            <tr key={entry.id} className="hover:bg-gray-50">
                              <td className="px-3 py-2 text-sm text-gray-500">{index + 1}</td>
                              <td className="px-3 py-2 text-sm font-medium text-brand-800">{entry.identification_no || '-'}</td>
                              <td className="px-3 py-2 text-sm text-gray-900 whitespace-nowrap">{entry.entry_date}</td>
                              <td className="px-3 py-2 text-sm text-gray-900 whitespace-nowrap">{to12Hour(entry.entry_time)}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{entry.customer_name || '-'}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{entry.product_name || '-'}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{entry.batch_lot_no || '-'}</td>
                              <td className="px-3 py-2 text-sm whitespace-nowrap">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${entry.sensitivity_fe_checked ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                  {entry.sensitivity_fe || '-'} {entry.sensitivity_fe_checked ? '\u2713' : '\u2717'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-sm whitespace-nowrap">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${entry.sensitivity_nfe_checked ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                  {entry.sensitivity_nfe || '-'} {entry.sensitivity_nfe_checked ? '\u2713' : '\u2717'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-sm whitespace-nowrap">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${entry.sensitivity_ss_checked ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                  {entry.sensitivity_ss || '-'} {entry.sensitivity_ss_checked ? '\u2713' : '\u2717'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-sm whitespace-nowrap">
                                {entry.stop_system_functional ? (
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${entry.stop_system_functional === 'Yes' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                    {entry.stop_system_functional}
                                  </span>
                                ) : '-'}
                              </td>
                              <td className="px-3 py-2 text-sm text-gray-900">{entry.corrective_action_on_detector || '-'}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{entry.corrective_action_on_product || '-'}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{entry.calibrated_by || '-'}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{entry.verified_by || '-'}</td>
                              <td className="px-3 py-2 text-sm text-gray-500">{entry.remarks || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : viewRecord ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm text-gray-500">No entries found for this record.</p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Record Modal */}
      {(editRecord || editLoading) && editFormData && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={() => { setEditRecord(null); setEditFormData(null) }} />

            <div className="relative bg-white rounded-lg shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden z-10">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-amber-500 to-amber-700 px-6 py-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Edit Record {editRecord ? `- ${editRecord.batch_id}` : ''}
                  </h3>
                  {editRecord && (
                    <p className="text-amber-100 text-sm mt-0.5">
                      {editRecord.entry_date} | Detector: {editRecord.identification_no}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => { setEditRecord(null); setEditFormData(null) }}
                  className="text-white hover:text-amber-200 transition-colors"
                >
                  <X className="h-6 w-6" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="overflow-y-auto max-h-[calc(90vh-140px)]">
                {editLoading ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm text-gray-500">Loading record for editing...</p>
                  </div>
                ) : editRecord ? (
                  <div className="p-6">
                    <MetalDetectorEditRows
                      entries={editFormData.entries}
                      warehouse={warehouse}
                      onChange={(entries) => setEditFormData(prev => prev ? { ...prev, entries } : prev)}
                    />
                    {/* LEGACY shared-record edit UI below — DISABLED, replaced by the per-row
                        MetalDetectorEditRows above. Kept temporarily; safe to delete wholesale. */}
                    {editFormData && (false as boolean) && (<>
                    {/* Record-level fields */}
                    <div>
                      <h4 className="text-md font-semibold text-gray-800 mb-3">Record Details</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                          <input
                            type="date"
                            value={editFormData.entry_date}
                            onChange={(e) => setEditFormData(prev => prev ? { ...prev, entry_date: e.target.value } : prev)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Time</label>
                          <div className="flex gap-1.5 items-center">
                            <select
                              value={parse12Hour(editFormData.entry_time).hour}
                              onChange={(e) => {
                                const { minute, period } = parse12Hour(editFormData.entry_time)
                                setEditFormData(prev => prev ? { ...prev, entry_time: to24Hour(Number(e.target.value), minute, period) } : prev)
                              }}
                              className="w-[65px] px-2 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                            >
                              {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                                <option key={h} value={h}>{h}</option>
                              ))}
                            </select>
                            <span className="text-gray-500 font-bold">:</span>
                            <select
                              value={parse12Hour(editFormData.entry_time).minute}
                              onChange={(e) => {
                                const { hour, period } = parse12Hour(editFormData.entry_time)
                                setEditFormData(prev => prev ? { ...prev, entry_time: to24Hour(hour, Number(e.target.value), period) } : prev)
                              }}
                              className="w-[65px] px-2 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                            >
                              {Array.from({ length: 60 }, (_, i) => i).map(m => (
                                <option key={m} value={m}>{m.toString().padStart(2, '0')}</option>
                              ))}
                            </select>
                            <select
                              value={parse12Hour(editFormData.entry_time).period}
                              onChange={(e) => {
                                const { hour, minute } = parse12Hour(editFormData.entry_time)
                                setEditFormData(prev => prev ? { ...prev, entry_time: to24Hour(hour, minute, e.target.value) } : prev)
                              }}
                              className="w-[60px] px-2 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                            >
                              <option value="AM">AM</option>
                              <option value="PM">PM</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Identification No (Detector)</label>
                          <select
                            value={editFormData.identification_no}
                            onChange={(e) => applyEditDetector(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                          >
                            {editFormData.identification_no && !detectorsForWarehouse(warehouse).some(d => d.identificationNo === editFormData.identification_no) && (
                              <option value={editFormData.identification_no}>{editFormData.identification_no} (current)</option>
                            )}
                            {detectorsForWarehouse(warehouse).map((d) => (
                              <option key={d.identificationNo} value={d.identificationNo}>
                                {d.identificationNo} · {d.srNo.replace(/[()]/g, '')}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                          <input
                            type="text"
                            value={editFormData.location}
                            readOnly
                            title="Auto-filled from the selected detector"
                            className="w-full px-3 py-2 border border-gray-200 rounded-md bg-gray-50 text-gray-600"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name</label>
                          <input
                            type="text"
                            value={editFormData.customer_name}
                            onChange={(e) => setEditFormData(prev => prev ? { ...prev, customer_name: e.target.value } : prev)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Batch/Lot No</label>
                          <input
                            type="text"
                            value={editFormData.batch_lot_no}
                            onChange={(e) => setEditFormData(prev => prev ? { ...prev, batch_lot_no: e.target.value } : prev)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <SignaturePicker
                          label="Calibrated / Checked By"
                          value={editFormData.calibrated_by}
                          onChange={(v) => setEditFormData(prev => prev ? { ...prev, calibrated_by: v } : prev)}
                          options={CHECKED_BY_OPTIONS}
                          roleHint="Quality Control Executive"
                          inputCls="w-full px-3 py-2 border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                          labelCls="block text-sm font-medium text-gray-700 mb-1"
                        />
                        <SignaturePicker
                          label="Verified By"
                          value={editFormData.verified_by}
                          onChange={(v) => setEditFormData(prev => prev ? { ...prev, verified_by: v } : prev)}
                          options={QC_VERIFIED_BY_OPTIONS}
                          roleHint="Quality Manager"
                          inputCls="w-full px-3 py-2 border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                          labelCls="block text-sm font-medium text-gray-700 mb-1"
                        />
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                          <input
                            type="text"
                            value={editFormData.remarks}
                            onChange={(e) => setEditFormData(prev => prev ? { ...prev, remarks: e.target.value } : prev)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Entry-level fields */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-md font-semibold text-gray-800">
                          Entries ({editFormData.entries.length})
                        </h4>
                        <button
                          type="button"
                          onClick={handleAddEditRow}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-500 hover:to-amber-700 rounded-md shadow-md hover:shadow-lg active:shadow-sm active:translate-y-[1px] transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500"
                          title="Add a new entry row"
                        >
                          <Plus className="w-4 h-4" />
                          Add Row
                        </button>
                      </div>
                      <div className="overflow-x-auto border border-gray-200 rounded-lg">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">#</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Batch/Lot</th>
                              <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">FE</th>
                              <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">NFE</th>
                              <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase">SS</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Corrective (Detector)</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Corrective (Product)</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Calibrated By</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Verified By</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Remarks</th>
                              <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase"></th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {editFormData.entries.map((entry, index) => (
                              <tr key={index}>
                                <td className="px-3 py-2 text-sm text-gray-500">{index + 1}</td>
                                <td className="px-3 py-2">
                                  <input
                                    type="date"
                                    value={entry.entry_date}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], entry_date: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-32 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <div className="flex gap-1 items-center">
                                    <select
                                      value={parse12Hour(entry.entry_time).hour}
                                      onChange={(e) => {
                                        const { minute, period } = parse12Hour(entry.entry_time)
                                        const newEntries = [...editFormData.entries]
                                        newEntries[index] = { ...newEntries[index], entry_time: to24Hour(Number(e.target.value), minute, period) }
                                        setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                      }}
                                      className="w-[50px] px-1 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                    >
                                      {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                                        <option key={h} value={h}>{h}</option>
                                      ))}
                                    </select>
                                    <span className="text-gray-500 text-sm">:</span>
                                    <select
                                      value={parse12Hour(entry.entry_time).minute}
                                      onChange={(e) => {
                                        const { hour, period } = parse12Hour(entry.entry_time)
                                        const newEntries = [...editFormData.entries]
                                        newEntries[index] = { ...newEntries[index], entry_time: to24Hour(hour, Number(e.target.value), period) }
                                        setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                      }}
                                      className="w-[50px] px-1 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                    >
                                      {Array.from({ length: 60 }, (_, i) => i).map(m => (
                                        <option key={m} value={m}>{m.toString().padStart(2, '0')}</option>
                                      ))}
                                    </select>
                                    <select
                                      value={parse12Hour(entry.entry_time).period}
                                      onChange={(e) => {
                                        const { hour, minute } = parse12Hour(entry.entry_time)
                                        const newEntries = [...editFormData.entries]
                                        newEntries[index] = { ...newEntries[index], entry_time: to24Hour(hour, minute, e.target.value) }
                                        setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                      }}
                                      className="w-[50px] px-1 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                    >
                                      <option value="AM">AM</option>
                                      <option value="PM">PM</option>
                                    </select>
                                  </div>
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="text"
                                    value={entry.customer_name}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], customer_name: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-24 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="text"
                                    value={entry.product_name}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], product_name: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-28 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="text"
                                    value={entry.batch_lot_no}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], batch_lot_no: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-24 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  />
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="text-[10px] text-gray-500 whitespace-nowrap">{entry.sensitivity_fe || '-'}</span>
                                    <label className="cursor-pointer inline-flex">
                                      <input type="checkbox" checked={entry.sensitivity_fe_checked} onChange={(e) => {
                                        const newEntries = [...editFormData.entries]
                                        newEntries[index] = { ...newEntries[index], sensitivity_fe_checked: e.target.checked }
                                        setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                      }} className="sr-only" />
                                      <div className={`w-6 h-6 border-2 rounded flex items-center justify-center transition-all ${entry.sensitivity_fe_checked ? 'bg-green-500 border-green-500' : 'bg-white border-gray-300'}`}>
                                        {entry.sensitivity_fe_checked && <Check className="w-4 h-4 text-white" />}
                                      </div>
                                    </label>
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="text-[10px] text-gray-500 whitespace-nowrap">{entry.sensitivity_nfe || '-'}</span>
                                    <label className="cursor-pointer inline-flex">
                                      <input type="checkbox" checked={entry.sensitivity_nfe_checked} onChange={(e) => {
                                        const newEntries = [...editFormData.entries]
                                        newEntries[index] = { ...newEntries[index], sensitivity_nfe_checked: e.target.checked }
                                        setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                      }} className="sr-only" />
                                      <div className={`w-6 h-6 border-2 rounded flex items-center justify-center transition-all ${entry.sensitivity_nfe_checked ? 'bg-green-500 border-green-500' : 'bg-white border-gray-300'}`}>
                                        {entry.sensitivity_nfe_checked && <Check className="w-4 h-4 text-white" />}
                                      </div>
                                    </label>
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="text-[10px] text-gray-500 whitespace-nowrap">{entry.sensitivity_ss || '-'}</span>
                                    <label className="cursor-pointer inline-flex">
                                      <input type="checkbox" checked={entry.sensitivity_ss_checked} onChange={(e) => {
                                        const newEntries = [...editFormData.entries]
                                        newEntries[index] = { ...newEntries[index], sensitivity_ss_checked: e.target.checked }
                                        setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                      }} className="sr-only" />
                                      <div className={`w-6 h-6 border-2 rounded flex items-center justify-center transition-all ${entry.sensitivity_ss_checked ? 'bg-green-500 border-green-500' : 'bg-white border-gray-300'}`}>
                                        {entry.sensitivity_ss_checked && <Check className="w-4 h-4 text-white" />}
                                      </div>
                                    </label>
                                  </div>
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="text"
                                    value={entry.corrective_action_on_detector}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], corrective_action_on_detector: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-28 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="text"
                                    value={entry.corrective_action_on_product}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], corrective_action_on_product: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-28 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <select
                                    value={entry.calibrated_by}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], calibrated_by: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-28 px-2 py-1 text-sm border border-gray-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  >
                                    <option value="">—</option>
                                    {entry.calibrated_by && !filterSignaturesByWarehouse(CHECKED_BY_OPTIONS, warehouse).some(o => o.name === entry.calibrated_by) && (
                                      <option value={entry.calibrated_by}>{entry.calibrated_by}</option>
                                    )}
                                    {filterSignaturesByWarehouse(CHECKED_BY_OPTIONS, warehouse).filter(o => o.name !== 'Other').map(o => (
                                      <option key={o.name} value={o.name}>{o.name}</option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-3 py-2">
                                  <select
                                    value={entry.verified_by}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], verified_by: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-28 px-2 py-1 text-sm border border-gray-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  >
                                    <option value="">—</option>
                                    {entry.verified_by && !filterSignaturesByWarehouse(QC_VERIFIED_BY_OPTIONS, warehouse).some(o => o.name === entry.verified_by) && (
                                      <option value={entry.verified_by}>{entry.verified_by}</option>
                                    )}
                                    {filterSignaturesByWarehouse(QC_VERIFIED_BY_OPTIONS, warehouse).filter(o => o.name !== 'Other').map(o => (
                                      <option key={o.name} value={o.name}>{o.name}</option>
                                    ))}
                                  </select>
                                </td>
                                <td className="px-3 py-2">
                                  <input
                                    type="text"
                                    value={entry.remarks}
                                    onChange={(e) => {
                                      const newEntries = [...editFormData.entries]
                                      newEntries[index] = { ...newEntries[index], remarks: e.target.value }
                                      setEditFormData(prev => prev ? { ...prev, entries: newEntries } : prev)
                                    }}
                                    className="w-24 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                  />
                                </td>
                                <td className="px-3 py-2 text-right">
                                  {editFormData.entries.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveEditRow(index)}
                                      className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                                      title="Remove row"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    </>)}
                  </div>
                ) : null}
              </div>

              {/* Modal Footer */}
              {editRecord && (
                <div className="border-t border-gray-200 px-6 py-4 flex justify-end space-x-3">
                  <button
                    onClick={() => { setEditRecord(null); setEditFormData(null) }}
                    className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    disabled={editSaving}
                    className="inline-flex items-center gap-2 px-5 py-2 border border-transparent rounded-md shadow-sm text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 disabled:opacity-50"
                  >
                    {editSaving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Submitting…
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" /> Submit
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Download Overlay — hidden offscreen, captured by html2pdf */}
      {downloadRecord && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-10000px',
            top: 0,
            width: '1123px',
            background: '#fff',
            zIndex: -1,
          }}
        >
          <div className="download-content" style={{ padding: '20px', width: '1123px', fontFamily: 'Arial, sans-serif', color: '#000' }}>
            {groupEntriesForPrint(downloadRecord.entries).map(({ identificationNo, layout, entries: groupEntries }, groupIndex, allGroups) => (
              <div key={`dl-${groupIndex}`} className="html2pdf__page-break" style={{ pageBreakAfter: groupIndex < allGroups.length - 1 ? 'always' : 'auto', marginBottom: groupIndex < allGroups.length - 1 ? '16px' : '0' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000' }}>
                  <thead>
                    <tr>
                      <td rowSpan={4} style={{ border: '1px solid #000', padding: '8px', textAlign: 'center', width: '150px', verticalAlign: 'middle' }}>
                        <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: '140px', height: '80px', objectFit: 'contain' }} />
                      </td>
                      <td rowSpan={2} style={{ border: '1px solid #000', padding: '6px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px' }}>
                        CANDOR FOODS PRIVATE LIMITED
                      </td>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px', width: '120px' }}>Issue Date:</td>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px', width: '110px' }}>05/02/2023</td>
                    </tr>
                    <tr>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>Issue No:</td>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>{layout.issueNo}</td>
                    </tr>
                    <tr>
                      <td rowSpan={2} style={{ border: '1px solid #000', padding: '6px', textAlign: 'center', fontSize: '12px' }}>
                        <div style={{ fontWeight: 'bold' }}>Format : CCP calibration, Monitoring and Verification Record</div>
                        <div style={{ fontWeight: 'bold' }}>(Metal Detector)</div>
                        <div style={{ fontSize: '11px', marginTop: '2px' }}>Document No: {layout.docNo}</div>
                      </td>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>Revision Date:</td>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>{layout.revisionDate}</td>
                    </tr>
                    <tr>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>Revision No.:</td>
                      <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>{layout.revisionNo}</td>
                    </tr>
                  </thead>
                </table>

                <div style={{ padding: '8px 4px', fontSize: '12px' }}>
                  Frequency: Start - Mid - End (Every Hour)
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000' }}>
                  <tbody>
                    <tr>
                      <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px', fontWeight: 'bold', backgroundColor: '#d9d9d9', width: '140px' }}>MACHINE DETAILS</td>
                      <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px', width: '200px' }}>{groupEntries[0]?.machine_details || 'METAL DETECTOR'}</td>
                      <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px' }}><strong>LOCATION:</strong> {groupEntries[0]?.location || ''}</td>
                      <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px', textAlign: 'right' }}><strong>Identification No:</strong> {identificationNo}</td>
                    </tr>
                  </tbody>
                </table>

                <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000', marginTop: '-2px' }}>
                  <thead>
                    <tr>
                      <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '80px', verticalAlign: 'middle' }}>DATE</th>
                      <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '60px', verticalAlign: 'middle' }}>TIME</th>
                      <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '110px', verticalAlign: 'middle' }}>PRODUCT NAME</th>
                      <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '80px', verticalAlign: 'middle' }}>BATCH/LOT<br />NO.</th>
                      <th colSpan={3} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold' }}>SENSITIVITIES</th>
                      {layout.stopCheckLabel && (
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '80px', verticalAlign: 'middle', lineHeight: '1.3' }}>{layout.stopCheckLabel.toUpperCase()}<br /><span style={{ fontWeight: 'normal' }}>(Yes/No)</span></th>
                      )}
                      <th colSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', lineHeight: '1.3' }}>IF METAL DETECTOR IS NOT<br />WORKING, CORRECTIVE ACTION<br />TAKEN ON</th>
                      <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '85px', verticalAlign: 'middle' }}>CALIBRATED/<br />MONITORED<br />BY</th>
                      <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '70px', verticalAlign: 'middle' }}>VERIFIED<br />BY</th>
                      <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '75px', verticalAlign: 'middle' }}>REMARKS</th>
                    </tr>
                    <tr>
                      <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '55px' }}>FE<br /><span style={{ fontWeight: 'normal' }}>{groupEntries[0]?.sensitivity_fe || '1 mm'}</span></th>
                      <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '55px' }}>NFE<br /><span style={{ fontWeight: 'normal' }}>{groupEntries[0]?.sensitivity_nfe || '1.2 mm'}</span></th>
                      <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '55px' }}>SS<br /><span style={{ fontWeight: 'normal' }}>{groupEntries[0]?.sensitivity_ss || '1.7 mm'}</span></th>
                      <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '90px' }}>ON METAL<br />DETECTOR</th>
                      <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '90px' }}>ON PRODUCT<br />PASSED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getPrintRows(groupEntries).map((entry, index) => (
                      <tr key={`dl-row-${index}`}>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center', height: '28px' }}>{entry?.entry_date || ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>{entry?.entry_time ? to12Hour(entry.entry_time) : ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>{entry?.product_name || ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>{entry?.batch_lot_no || ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '12px', textAlign: 'center' }}>{entry ? (entry.sensitivity_fe_checked ? '✓' : '') : ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '12px', textAlign: 'center' }}>{entry ? (entry.sensitivity_nfe_checked ? '✓' : '') : ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '12px', textAlign: 'center' }}>{entry ? (entry.sensitivity_ss_checked ? '✓' : '') : ''}</td>
                        {layout.stopCheckLabel && (
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>{entry?.stop_system_functional || ''}</td>
                        )}
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>{entry?.corrective_action_on_detector || ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>{entry?.corrective_action_on_product || ''}</td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                          <SignatureCell name={entry?.calibrated_by} maxHeight={26} maxWidth={70} />
                        </td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                          <SignatureCell name={entry?.verified_by} maxHeight={26} maxWidth={70} />
                        </td>
                        <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>{entry?.remarks || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div style={{ marginTop: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', paddingLeft: '20px', paddingRight: '20px' }}>
                  <div><strong>Prepared By:</strong> {layout.preparedBy}</div>
                  <div style={{ border: '2px solid #000', padding: '4px 16px', fontSize: '11px', fontWeight: 'bold', textAlign: 'center' }}>
                    CONTROLLED<br />COPY
                  </div>
                  <div><strong>Approved By:</strong> FSTL</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Toast: PDF generating */}
      {downloadingId !== null && (
        <div className="fixed bottom-6 right-6 z-[70] bg-purple-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 text-sm font-medium">
          <Loader2 className="w-4 h-4 animate-spin" />
          Generating PDF…
        </div>
      )}

      {/* Print Overlay — auto-triggers window.print() once mounted */}
      {(printRecord || printLoading) && (
        <div className="print-overlay fixed inset-0 z-[60] bg-white overflow-y-auto">
          {printLoading ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-gray-500">Loading record for print...</p>
            </div>
          ) : printRecord ? (
            <div className="print-content" style={{ padding: '20px', maxWidth: '1100px', margin: '0 auto', fontFamily: 'Arial, sans-serif' }}>
              {groupEntriesForPrint(printRecord.entries).map(({ identificationNo, layout, entries: groupEntries }, groupIndex, allGroups) => (
                <div key={groupIndex} className="print-page" style={{ pageBreakAfter: groupIndex < allGroups.length - 1 ? 'always' : 'auto' }}>
                  {/* ===== DOCUMENT START ===== */}
                  <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000' }}>
                    {/* Company Header */}
                    <thead>
                      <tr>
                        <td rowSpan={4} style={{ border: '1px solid #000', padding: '8px', textAlign: 'center', width: '150px', verticalAlign: 'middle' }}>
                          <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: '140px', height: '80px', objectFit: 'contain' }} />
                        </td>
                        <td rowSpan={2} style={{ border: '1px solid #000', padding: '6px', textAlign: 'center', fontWeight: 'bold', fontSize: '14px' }}>
                          CANDOR FOODS PRIVATE LIMITED
                        </td>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px', width: '120px' }}>Issue Date:</td>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px', width: '110px' }}>05/02/2023</td>
                      </tr>
                      <tr>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>Issue No:</td>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>{layout.issueNo}</td>
                      </tr>
                      <tr>
                        <td rowSpan={2} style={{ border: '1px solid #000', padding: '6px', textAlign: 'center', fontSize: '12px' }}>
                          <div style={{ fontWeight: 'bold' }}>Format : CCP calibration, Monitoring and Verification Record</div>
                          <div style={{ fontWeight: 'bold' }}>(Metal Detector)</div>
                          <div style={{ fontSize: '11px', marginTop: '2px' }}>Document No: {layout.docNo}</div>
                        </td>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>Revision Date:</td>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>{layout.revisionDate}</td>
                      </tr>
                      <tr>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>Revision No.:</td>
                        <td style={{ border: '1px solid #000', padding: '4px 8px', fontSize: '11px' }}>{layout.revisionNo}</td>
                      </tr>
                    </thead>
                  </table>

                  {/* Frequency Line */}
                  <div style={{ padding: '8px 4px', fontSize: '12px' }}>
                    Frequency: Start - Mid - End (Every Hour)
                  </div>

                  {/* Machine Details Row */}
                  <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000' }}>
                    <tbody>
                      <tr>
                        <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px', fontWeight: 'bold', backgroundColor: '#d9d9d9', width: '140px' }}>
                          MACHINE DETAILS
                        </td>
                        <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px', width: '200px' }}>
                          {groupEntries[0]?.machine_details || 'METAL DETECTOR'}
                        </td>
                        <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px' }}>
                          <strong>LOCATION:</strong> {groupEntries[0]?.location || ''}
                        </td>
                        <td style={{ border: '1px solid #000', padding: '6px 10px', fontSize: '11px', textAlign: 'right' }}>
                          <strong>Identification No:</strong> {identificationNo}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Main Data Table */}
                  <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000', marginTop: '-2px' }}>
                    <thead>
                      <tr>
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '80px', verticalAlign: 'middle' }}>
                          DATE
                        </th>
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '60px', verticalAlign: 'middle' }}>
                          TIME
                        </th>
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '110px', verticalAlign: 'middle' }}>
                          PRODUCT NAME
                        </th>
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '80px', verticalAlign: 'middle' }}>
                          BATCH/LOT<br />NO.
                        </th>
                        <th colSpan={3} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold' }}>
                          SENSITIVITIES
                        </th>
                        {layout.stopCheckLabel && (
                          <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '80px', verticalAlign: 'middle', lineHeight: '1.3' }}>
                            {layout.stopCheckLabel.toUpperCase()}<br /><span style={{ fontWeight: 'normal' }}>(Yes/No)</span>
                          </th>
                        )}
                        <th colSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', lineHeight: '1.3' }}>
                          IF METAL DETECTOR IS NOT<br />WORKING, CORRECTIVE ACTION<br />TAKEN ON
                        </th>
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '85px', verticalAlign: 'middle' }}>
                          CALIBRATED/<br />MONITORED<br />BY
                        </th>
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '70px', verticalAlign: 'middle' }}>
                          VERIFIED<br />BY
                        </th>
                        <th rowSpan={2} style={{ border: '1px solid #000', padding: '4px', fontSize: '10px', textAlign: 'center', fontWeight: 'bold', width: '75px', verticalAlign: 'middle' }}>
                          REMARKS
                        </th>
                      </tr>
                      <tr>
                        <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '55px' }}>
                          FE<br /><span style={{ fontWeight: 'normal' }}>{groupEntries[0]?.sensitivity_fe || '1 mm'}</span>
                        </th>
                        <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '55px' }}>
                          NFE<br /><span style={{ fontWeight: 'normal' }}>{groupEntries[0]?.sensitivity_nfe || '1.2 mm'}</span>
                        </th>
                        <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '55px' }}>
                          SS<br /><span style={{ fontWeight: 'normal' }}>{groupEntries[0]?.sensitivity_ss || '1.7 mm'}</span>
                        </th>
                        <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '90px' }}>
                          ON METAL<br />DETECTOR
                        </th>
                        <th style={{ border: '1px solid #000', padding: '4px', fontSize: '9px', textAlign: 'center', fontWeight: 'bold', width: '90px' }}>
                          ON PRODUCT<br />PASSED
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {getPrintRows(groupEntries).map((entry, index) => (
                        <tr key={index}>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center', height: '28px' }}>
                            {entry?.entry_date || ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            {entry?.entry_time ? to12Hour(entry.entry_time) : ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            {entry?.product_name || ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            {entry?.batch_lot_no || ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '12px', textAlign: 'center' }}>
                            {entry ? (entry.sensitivity_fe_checked ? '\u2713' : '') : ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '12px', textAlign: 'center' }}>
                            {entry ? (entry.sensitivity_nfe_checked ? '\u2713' : '') : ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '12px', textAlign: 'center' }}>
                            {entry ? (entry.sensitivity_ss_checked ? '\u2713' : '') : ''}
                          </td>
                          {layout.stopCheckLabel && (
                            <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                              {entry?.stop_system_functional || ''}
                            </td>
                          )}
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            {entry?.corrective_action_on_detector || ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            {entry?.corrective_action_on_product || ''}
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            <SignatureCell name={entry?.calibrated_by} maxHeight={26} maxWidth={70} />
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            <SignatureCell name={entry?.verified_by} maxHeight={26} maxWidth={70} />
                          </td>
                          <td style={{ border: '1px solid #000', padding: '4px 6px', fontSize: '10px', textAlign: 'center' }}>
                            {entry?.remarks || ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Footer */}
                  <div style={{ marginTop: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', paddingLeft: '20px', paddingRight: '20px' }}>
                    <div>
                      <strong>Prepared By:</strong> {layout.preparedBy}
                    </div>
                    <div style={{ border: '2px solid #000', padding: '4px 16px', fontSize: '11px', fontWeight: 'bold', textAlign: 'center' }}>
                      CONTROLLED<br />COPY
                    </div>
                    <div>
                      <strong>Approved By:</strong> FSTL
                    </div>
                  </div>
                  {/* ===== DOCUMENT END ===== */}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          html, body {
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          /* Hide ALL top-level elements */
          body > * {
            display: none !important;
          }
          /* Show the ancestor chain - use * instead of div to also match <main>, <aside>, etc. */
          body > *:has(.print-content) {
            display: block !important;
          }
          /* Reset ALL ancestor containers (div, main, section, etc.) to normal flow */
          *:has(.print-content) {
            display: block !important;
            position: static !important;
            overflow: visible !important;
            height: auto !important;
            width: 100% !important;
            min-height: 0 !important;
            max-height: none !important;
            padding: 0 !important;
            margin: 0 !important;
            border: none !important;
            background: none !important;
          }
          /* Hide siblings at every level (sidebar, header, page content, etc.) */
          *:has(.print-content) > *:not(:has(.print-content)):not(.print-content) {
            display: none !important;
          }
          .print-content {
            display: block !important;
            position: static !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
          }
          /* Force each identification group onto a separate page */
          .print-page {
            page-break-after: always;
            break-after: page;
          }
          .print-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: landscape;
            margin: 0;
          }
          .print-page {
            padding: 10mm;
          }
        }
      `}</style>
    </DashboardLayout>
  )
}
