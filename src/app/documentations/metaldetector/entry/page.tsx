'use client'

import { formatPlant } from '@/lib/warehouseAccess'
import { useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import DashboardLayout from '@/components/layout/DashboardLayout'
import { ArrowLeft, Check, Loader2, X, Copy, Pencil } from 'lucide-react'
import WarehouseSelector, { getStoredWarehouse, WarehouseCode } from '@/components/ui/WarehouseSelector'
import SignaturePicker from '@/components/ui/SignaturePicker'
import { CHECKED_BY_OPTIONS, QC_VERIFIED_BY_OPTIONS } from '@/lib/signatures'
// The machine list lives in one place only — this page and the edit modal on
// the records list both read it, so a spec change can never apply to just one.
import { METAL_DETECTOR_OPTIONS, detectorsForWarehouse, stopCheckLabel } from '@/lib/metalDetectors'
import { useDatesLockedForUser, useFormShortcutsBlocked } from '@/lib/useFormRestrictions'

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000'

// JSON headers plus the logged-in user's bearer token, sent with every mutation.
const authJsonHeaders = (): Record<string, string> => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}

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

// Parse 24hr time string into 12hr components
const parse12Hour = (time24: string): { hour: number; minute: number; period: string } => {
  if (!time24) {
    const now = new Date()
    const h = now.getHours()
    return { hour: h === 0 ? 12 : h > 12 ? h - 12 : h, minute: now.getMinutes(), period: h >= 12 ? 'PM' : 'AM' }
  }
  const [h, m] = time24.split(':').map(Number)
  return { hour: h === 0 ? 12 : h > 12 ? h - 12 : h, minute: m, period: h >= 12 ? 'PM' : 'AM' }
}

interface MetalDetectorFormData {
  id?: string
  dbEntryId?: number
  machineDetails: string
  location: string
  identificationNo: string
  date: string
  time: string
  customerName: string
  productName: string
  batchLotNo: string
  sensitivityFE: string
  sensitivityNFE: string
  sensitivitySS: string
  sensitivityFEChecked: boolean
  sensitivityNFEChecked: boolean
  sensitivitySSChecked: boolean
  correctiveActionOnDetector: string
  correctiveActionOnProduct: string
  /** "Yes" / "No" — Conveyor Stop Mechanism / System Interlock Functional. */
  stopSystemFunctional: string
  calibratedBy: string
  verifiedBy: string
  remarks: string
}

const pad2 = (n: number) => String(n).padStart(2, '0')

/**
 * For everyone but super admins the date and time are fixed: a new entry is
 * recorded at the moment it is added, in local time, and an entry being edited
 * keeps its saved date and time. Super admins pick any date and time.
 */
const nowStamp = (): { date: string; time: string } => {
  const d = new Date()
  return {
    date: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
    time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
  }
}

export default function MetalDetectorEntryPage() {
  const router = useRouter()
  // Recreate is super admins only.
  const shortcutsBlocked = useFormShortcutsBlocked()
  // Date and time are fixed for everyone but super admins.
  const datesLocked = useDatesLockedForUser()
  const searchParams = useSearchParams()
  const resumeRecordId = searchParams.get('resumeRecordId')
  const warehouseParam = searchParams.get('warehouse') as WarehouseCode | null


  const getDefaultFormData = (): MetalDetectorFormData => ({
    machineDetails: 'Metal Detector',
    location: '',
    identificationNo: '',
    ...nowStamp(),
    customerName: '',
    productName: '',
    batchLotNo: '',
    sensitivityFE: '',
    sensitivityNFE: '',
    sensitivitySS: '',
    sensitivityFEChecked: true,
    sensitivityNFEChecked: true,
    sensitivitySSChecked: true,
    correctiveActionOnDetector: 'NO',
    correctiveActionOnProduct: 'NO',
    stopSystemFunctional: 'Yes',
    calibratedBy: '',
    verifiedBy: 'Pooja Parkar',
    remarks: ''
  })

  const [formData, setFormData] = useState<MetalDetectorFormData>(getDefaultFormData)
  const [records, setRecords] = useState<MetalDetectorFormData[]>([])
  const [editingIndex, setEditingIndex] = useState<number | null>(null)  // row being edited (null = add mode)

  // While adding, the shown date and time follow the clock (it is stamped
  // again when the entry is added). An entry being edited keeps its own, and a
  // super admin's choice is left alone.
  useEffect(() => {
    if (editingIndex !== null || !datesLocked) return
    const tick = () => setFormData(prev => ({ ...prev, ...nowStamp() }))
    tick()
    const timer = setInterval(tick, 15_000)
    return () => clearInterval(timer)
  }, [editingIndex, datesLocked])
  const formCardRef = useRef<HTMLDivElement>(null)
  const [currentRecordId, setCurrentRecordId] = useState<number | null>(null)
  const [batchId, setBatchId] = useState<string>('')
  const [isSavingEntry, setIsSavingEntry] = useState(false)
  const [isFinalizing, setIsFinalizing] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false)
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseCode>('A185')

  // Sync with global warehouse selector (from documentations/training navbars)
  // When resuming a draft, prefer the warehouse from URL params to avoid mismatch
  useEffect(() => {
    const initialWarehouse = warehouseParam || getStoredWarehouse()
    setSelectedWarehouse(initialWarehouse)
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.warehouse) {
        setSelectedWarehouse(detail.warehouse)
        // Clear current detector selection since the available list just changed
        setFormData(prev => ({
          ...prev,
          identificationNo: '',
          location: '',
          sensitivityFE: '',
          sensitivityNFE: '',
          sensitivitySS: '',
        }))
      }
    }
    window.addEventListener('warehouseChanged', handler)
    return () => window.removeEventListener('warehouseChanged', handler)
  }, [warehouseParam])

  // Derived list of detector options for the currently active warehouse
  const filteredDetectorOptions = detectorsForWarehouse(selectedWarehouse)

  // Resume a pending record if resumeRecordId is provided
  // Use warehouseParam directly to avoid stale selectedWarehouse state
  useEffect(() => {
    if (resumeRecordId) {
      const recordId = parseInt(resumeRecordId)
      setCurrentRecordId(recordId)
      const wh = warehouseParam || getStoredWarehouse()
      // Fetch existing entries for this record
      fetchExistingEntries(recordId, wh)
    }
  }, [resumeRecordId, warehouseParam])

  const fetchExistingEntries = async (recordId: number, warehouseOverride?: string) => {
    const wh = warehouseOverride || selectedWarehouse
    try {
      const response = await fetch(`${API_BASE}/metaldetector/${recordId}?warehouse=${wh}`)
      if (!response.ok) return

      const data = await response.json()
      setBatchId(data.batch_id)

      // Convert DB entries to local format for display
      const existingRecords: MetalDetectorFormData[] = data.entries.map((entry: any) => ({
        id: `db-${entry.id}`,
        dbEntryId: entry.id,
        machineDetails: entry.machine_details || 'Metal Detector',
        location: entry.location || '',
        identificationNo: entry.identification_no || '',
        date: entry.entry_date || '',
        time: entry.entry_time || '',
        customerName: entry.customer_name || '',
        productName: entry.product_name || '',
        batchLotNo: entry.batch_lot_no || '',
        sensitivityFE: entry.sensitivity_fe || '',
        sensitivityNFE: entry.sensitivity_nfe || '',
        sensitivitySS: entry.sensitivity_ss || '',
        sensitivityFEChecked: entry.sensitivity_fe_checked || false,
        sensitivityNFEChecked: entry.sensitivity_nfe_checked || false,
        sensitivitySSChecked: entry.sensitivity_ss_checked || false,
        correctiveActionOnDetector: entry.corrective_action_on_detector || '',
        correctiveActionOnProduct: entry.corrective_action_on_product || '',
        stopSystemFunctional: entry.stop_system_functional || '',
        calibratedBy: entry.calibrated_by || '',
        verifiedBy: entry.verified_by || '',
        remarks: entry.remarks || ''
      }))

      setRecords(existingRecords)
    } catch (error) {
      console.error('Error fetching existing entries:', error)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked
      setFormData(prev => ({
        ...prev,
        [name]: checked
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }))
    }
  }

  const handleIdentificationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value
    const selectedDetector = METAL_DETECTOR_OPTIONS.find(option =>
      `${option.identificationNo}-${option.srNo}` === selectedId
    )

    if (selectedDetector) {
      setFormData(prev => ({
        ...prev,
        identificationNo: selectedDetector.identificationNo,
        location: selectedDetector.location,
        sensitivityFE: selectedDetector.sensitivityFE,
        sensitivityNFE: selectedDetector.sensitivityNFE,
        sensitivitySS: selectedDetector.sensitivitySS
      }))
    }
  }

  // Map the local camelCase form into the backend's snake_case entry fields (used for PUT update).
  const toEntryPayload = (fd: MetalDetectorFormData) => ({
    entry_date: fd.date,
    entry_time: fd.time,
    identification_no: fd.identificationNo,
    location: fd.location,
    machine_details: fd.machineDetails,
    customer_name: fd.customerName,
    product_name: fd.productName,
    batch_lot_no: fd.batchLotNo,
    sensitivity_fe: fd.sensitivityFE,
    sensitivity_nfe: fd.sensitivityNFE,
    sensitivity_ss: fd.sensitivitySS,
    sensitivity_fe_checked: fd.sensitivityFEChecked,
    sensitivity_nfe_checked: fd.sensitivityNFEChecked,
    sensitivity_ss_checked: fd.sensitivitySSChecked,
    corrective_action_on_detector: fd.correctiveActionOnDetector,
    corrective_action_on_product: fd.correctiveActionOnProduct,
    stop_system_functional: stopCheckLabel(fd.identificationNo) ? fd.stopSystemFunctional : '',
    calibrated_by: fd.calibratedBy,
    verified_by: fd.verifiedBy,
    remarks: fd.remarks,
  })

  const scrollToForm = () => formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  // Copy a saved row's values into the form as a brand-new entry (date/time reset to now,
  // since the same time can't repeat for one detector). User tweaks & taps "Add Row".
  // Any carried id/dbEntryId is harmless: add-mode saves via POST (backend ignores extras)
  // and is overwritten with the fresh ids once the new entry is saved.
  const handleRecreateEntry = (index: number) => {
    setEditingIndex(null)
    setFormData({
      ...records[index],
      id: undefined,
      dbEntryId: undefined,
      ...nowStamp(),
    })
    scrollToForm()
  }

  // Load a saved row into the form for in-place editing (keeps its date/time).
  // The DB target is resolved from editingIndex → records[editingIndex].dbEntryId on submit.
  const handleEditEntry = (index: number) => {
    setFormData({ ...records[index] })
    setEditingIndex(index)
    scrollToForm()
  }

  const handleCancelEdit = () => {
    setEditingIndex(null)
    setFormData(getDefaultFormData())
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // A new entry takes the current date and time; an edited one keeps its own.
    // A super admin's entry keeps the date and time they chose.
    const stamped = editingIndex !== null || !datesLocked ? formData : { ...formData, ...nowStamp() }
    // Only detectors listed in MD_DOC_LAYOUTS have the stop-system check.
    const entry = stopCheckLabel(stamped.identificationNo) ? stamped : { ...stamped, stopSystemFunctional: '' }

    // A time may be used only once per Identification No — different detectors can share a time.
    // Skip the row currently being edited so it doesn't clash with itself.
    if (records.some((r, i) => i !== editingIndex && r.date === entry.date && r.time === entry.time && r.identificationNo === entry.identificationNo)) {
      alert(`An entry with time ${to12Hour(entry.time)} already exists for this Identification No. Please pick a different time.`)
      return
    }

    setIsSavingEntry(true)

    // ── Edit mode: update the existing DB entry in place ──
    if (editingIndex !== null) {
      const target = records[editingIndex]
      try {
        const response = await fetch(`${API_BASE}/metaldetector/entry/${target.dbEntryId}?warehouse=${selectedWarehouse}`, {
          method: 'PUT',
          headers: authJsonHeaders(),
          body: JSON.stringify(toEntryPayload(formData)),
        })
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}))
          throw new Error(errData.detail || `Failed to update entry: ${response.statusText}`)
        }
        setRecords(prev => prev.map((r, i) => (i === editingIndex ? { ...formData, id: r.id, dbEntryId: r.dbEntryId } : r)))
        setEditingIndex(null)
        setFormData(getDefaultFormData())
      } catch (error: any) {
        console.error('Error updating entry:', error)
        alert(error.message || 'Failed to update entry. Please try again.')
      } finally {
        setIsSavingEntry(false)
      }
      return
    }

    try {
      const response = await fetch(`${API_BASE}/metaldetector/entry?warehouse=${selectedWarehouse}`, {
        method: 'POST',
        headers: authJsonHeaders(),
        body: JSON.stringify({
          record_id: currentRecordId,
          entry
        })
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || `Failed to save entry: ${response.statusText}`)
      }

      const result = await response.json()

      // Set the record_id for subsequent entries
      if (!currentRecordId) {
        setCurrentRecordId(result.record_id)
        setBatchId(result.batch_id)
      }

      // Add to local display list with DB entry ID
      setRecords(prev => [...prev, {
        ...entry,
        id: `db-${result.entry_id}`,
        dbEntryId: result.entry_id
      }])

      // Reset the form for the next entry. A super admin back-filling a day
      // keeps the date they picked.
      setFormData(datesLocked ? getDefaultFormData() : { ...getDefaultFormData(), date: entry.date })

    } catch (error: any) {
      console.error('Error saving entry:', error)
      alert(error.message || 'Failed to save entry. Please try again.')
    } finally {
      setIsSavingEntry(false)
    }
  }

  const handleDeleteEntry = async (index: number) => {
    const record = records[index]

    if (record.dbEntryId) {
      try {
        const response = await fetch(`${API_BASE}/metaldetector/entry/${record.dbEntryId}?warehouse=${selectedWarehouse}`, {
          method: 'DELETE',
          headers: authJsonHeaders(),
        })
        if (!response.ok) {
          alert('Failed to delete entry from database')
          return
        }
      } catch (error) {
        console.error('Error deleting entry:', error)
        alert('Failed to delete entry')
        return
      }
    }

    setRecords(prev => prev.filter((_, i) => i !== index))
  }

  const handleFinalizeRecord = async () => {
    if (!currentRecordId || records.length === 0) {
      alert('No entries to save.')
      return
    }

    setIsFinalizing(true)

    try {
      const response = await fetch(`${API_BASE}/metaldetector/${currentRecordId}/finalize?warehouse=${selectedWarehouse}`, {
        method: 'POST',
        headers: authJsonHeaders()
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || 'Failed to finalize record')
      }

      alert('Records saved successfully!')

      // Clear local state
      setRecords([])
      setFormData(getDefaultFormData())
      setCurrentRecordId(null)
      setBatchId('')

      // Redirect to main page
      router.push('/documentations/metaldetector')

    } catch (error: any) {
      console.error('Error finalizing record:', error)
      alert(error.message || 'Failed to save records. Please try again.')
    } finally {
      setIsFinalizing(false)
    }
  }

  const handleClearAllData = () => {
    if (confirm('Are you sure you want to clear all form data and records? This action cannot be undone.')) {
      setFormData(getDefaultFormData())
      setRecords([])
      setEditingIndex(null)
      setCurrentRecordId(null)
      setBatchId('')
    }
  }

  const handleCancelPendingRecord = async () => {
    if (!currentRecordId) return

    setIsCancelling(true)
    try {
      const response = await fetch(`${API_BASE}/metaldetector/${currentRecordId}/cancel?warehouse=${selectedWarehouse}`, {
        method: 'POST',
        headers: authJsonHeaders()
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || 'Failed to cancel record')
      }

      // Clear local state and redirect
      setRecords([])
      setFormData(getDefaultFormData())
      setCurrentRecordId(null)
      setBatchId('')
      setShowCancelConfirm(false)
      router.push('/documentations/metaldetector')
    } catch (error: any) {
      console.error('Error cancelling record:', error)
      alert(error.message || 'Failed to cancel record. Please try again.')
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-3 sm:space-y-6 pb-6">
        <div className="sticky top-0 z-20 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 py-2 bg-white/85 backdrop-blur-md border-b border-gray-200 flex items-center justify-between gap-2">
          <button
            onClick={() => router.push('/documentations/metaldetector')}
            className="flex items-center text-gray-600 hover:text-gray-900 active:text-gray-900 transition-colors py-2"
          >
            <ArrowLeft className="h-5 w-5 mr-1.5 flex-shrink-0" />
            <span className="text-sm sm:text-base">Back</span>
          </button>

          <div className="flex items-center gap-2">
            <WarehouseSelector />
            {currentRecordId && (
              <>
                <span className="px-2.5 py-1 text-xs font-medium rounded-full bg-orange-100 text-orange-700">
                  Pending · {batchId}
                </span>
                <button
                  onClick={() => setShowCancelConfirm(true)}
                  disabled={records.length > 0}
                  title={records.length > 0 ? 'Delete all entries first to cancel' : 'Cancel this pending record'}
                  className={`px-2.5 py-1 text-xs font-medium rounded-full flex items-center gap-1 transition-colors ${
                    records.length > 0
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-red-100 text-red-700 hover:bg-red-200 active:bg-red-300'
                  }`}
                >
                  <X className="w-3 h-3" />
                  Cancel
                </button>
              </>
            )}
            {(formData.customerName || formData.productName || formData.batchLotNo || records.length > 0) && (
              <button
                onClick={handleClearAllData}
                className="px-3 py-2 text-xs sm:text-sm font-medium text-red-600 border border-red-300 rounded-lg hover:bg-red-50 active:bg-red-100 transition-colors"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        <div
          ref={formCardRef}
          className={`bg-white rounded-xl shadow-sm sm:shadow-lg border scroll-mt-16 transition-shadow ${
            editingIndex !== null ? 'border-amber-400 ring-2 ring-amber-300' : 'border-gray-200'
          }`}
        >
          <div className="bg-gradient-to-r from-brand-500 to-brand-600 px-4 sm:px-6 py-3 sm:py-4 rounded-t-xl">
            <h3 className="text-base sm:text-xl font-bold text-white leading-tight">
              CCP Calibration & Verification Record
            </h3>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mt-1 gap-1">
              <p className="text-xs sm:text-sm text-brand-100">
                {formatPlant(selectedWarehouse) === 'W202' ? 'CFPLA.C2.F.24' : 'CFPLB.C2.F.18'} | Every Hour
              </p>
              <div className="flex items-center text-xs text-brand-100">
                <div className="w-1.5 h-1.5 bg-green-300 rounded-full mr-1.5 animate-pulse"></div>
                Each entry saves to database instantly
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="px-3 sm:px-5 py-3 sm:py-4 space-y-4">
            {editingIndex !== null && (
              <div className="flex items-center justify-between gap-2 -mt-1 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                <span className="text-xs sm:text-sm font-medium flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5 flex-shrink-0" />
                  Editing entry #{editingIndex + 1} — update the fields and tap “Update Row”.
                </span>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="text-xs font-semibold text-amber-700 hover:text-amber-900 underline underline-offset-2 flex-shrink-0"
                >
                  Cancel edit
                </button>
              </div>
            )}
            {/* Detector Selection */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                  Identification No <span className="text-red-500">*</span>
                </label>
                <select
                  name="identificationNo"
                  value={formData.identificationNo ? `${formData.identificationNo}-${METAL_DETECTOR_OPTIONS.find(opt => opt.identificationNo === formData.identificationNo)?.srNo || ''}` : ''}
                  onChange={handleIdentificationChange}
                  className="w-full px-3 py-2.5 text-sm sm:text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 bg-white"
                  required
                >
                  <option value="">Select Detector ({selectedWarehouse})</option>
                  {filteredDetectorOptions.map((option, index) => (
                    <option key={`${selectedWarehouse}-${index}`} value={`${option.identificationNo}-${option.srNo}`}>
                      {option.identificationNo} · {option.srNo.replace(/[()]/g, '')}
                    </option>
                  ))}
                </select>
              </div>

              {/* Auto-filled info chips */}
              {formData.identificationNo && (
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded-full ${
                      formatPlant(selectedWarehouse) === 'W202' ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-700'
                    }`}
                  >
                    {selectedWarehouse}
                  </span>
                  {formData.location && (
                    <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-600">
                      📍 {formData.location}
                    </span>
                  )}
                  <span className="inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-600">
                    {formData.machineDetails}
                  </span>
                </div>
              )}
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                  Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={datesLocked ? undefined : handleInputChange}
                  readOnly={datesLocked}
                  title={datesLocked ? 'Recorded automatically — dates cannot be changed' : undefined}
                  className={`w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg ${datesLocked ? 'bg-gray-50 cursor-not-allowed' : 'bg-white focus:outline-none focus:ring-2 focus:ring-brand-500'}`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                  Time <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-1.5 items-center">
                  <select
                    value={parse12Hour(formData.time).hour}
                    onChange={datesLocked ? undefined : (e) => {
                      const { minute, period } = parse12Hour(formData.time)
                      setFormData(prev => ({ ...prev, time: to24Hour(Number(e.target.value), minute, period) }))
                    }}
                    disabled={datesLocked}
                    title={datesLocked ? "Recorded automatically — times cannot be changed" : undefined}
                    className={`w-[70px] px-2 py-2.5 text-base border border-gray-300 rounded-lg ${datesLocked ? 'bg-gray-50' : 'bg-white focus:outline-none focus:ring-2 focus:ring-brand-500'}`}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                  <span className="text-gray-500 font-bold">:</span>
                  <select
                    value={parse12Hour(formData.time).minute}
                    onChange={datesLocked ? undefined : (e) => {
                      const { hour, period } = parse12Hour(formData.time)
                      setFormData(prev => ({ ...prev, time: to24Hour(hour, Number(e.target.value), period) }))
                    }}
                    disabled={datesLocked}
                    title={datesLocked ? "Recorded automatically — times cannot be changed" : undefined}
                    className={`w-[70px] px-2 py-2.5 text-base border border-gray-300 rounded-lg ${datesLocked ? 'bg-gray-50' : 'bg-white focus:outline-none focus:ring-2 focus:ring-brand-500'}`}
                  >
                    {Array.from({ length: 60 }, (_, i) => i).map(m => (
                      <option key={m} value={m}>{m.toString().padStart(2, '0')}</option>
                    ))}
                  </select>
                  <select
                    value={parse12Hour(formData.time).period}
                    onChange={datesLocked ? undefined : (e) => {
                      const { hour, minute } = parse12Hour(formData.time)
                      setFormData(prev => ({ ...prev, time: to24Hour(hour, minute, e.target.value) }))
                    }}
                    disabled={datesLocked}
                    title={datesLocked ? "Recorded automatically — times cannot be changed" : undefined}
                    className={`w-[65px] px-2 py-2.5 text-base border border-gray-300 rounded-lg ${datesLocked ? 'bg-gray-50' : 'bg-white focus:outline-none focus:ring-2 focus:ring-brand-500'}`}
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Customer, Product, Batch */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="customerName"
                  value={formData.customerName}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Customer name"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                    Product Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="productName"
                    value={formData.productName}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                    placeholder="Product name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                    Batch/Lot No. <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="batchLotNo"
                    value={formData.batchLotNo}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                    placeholder="Batch/lot number"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Sensitivities */}
            <div className="bg-gray-50 rounded-lg p-3 sm:p-4 -mx-1">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Sensitivities</h4>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">FE</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      name="sensitivityFE"
                      value={formData.sensitivityFE}
                      className="w-full min-w-0 px-2 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                      placeholder="Auto"
                      readOnly
                    />
                    <label className="relative flex-shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        name="sensitivityFEChecked"
                        checked={formData.sensitivityFEChecked}
                        onChange={handleInputChange}
                        className="sr-only"
                      />
                      <div className={`w-9 h-9 border-2 rounded-lg flex items-center justify-center transition-all ${
                        formData.sensitivityFEChecked
                          ? 'bg-green-500 border-green-500 shadow-sm'
                          : 'bg-white border-gray-300 active:border-gray-400'
                      }`}>
                        {formData.sensitivityFEChecked && (
                          <Check className="w-5 h-5 text-white" />
                        )}
                      </div>
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">NFE</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      name="sensitivityNFE"
                      value={formData.sensitivityNFE}
                      className="w-full min-w-0 px-2 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                      placeholder="Auto"
                      readOnly
                    />
                    <label className="relative flex-shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        name="sensitivityNFEChecked"
                        checked={formData.sensitivityNFEChecked}
                        onChange={handleInputChange}
                        className="sr-only"
                      />
                      <div className={`w-9 h-9 border-2 rounded-lg flex items-center justify-center transition-all ${
                        formData.sensitivityNFEChecked
                          ? 'bg-green-500 border-green-500 shadow-sm'
                          : 'bg-white border-gray-300 active:border-gray-400'
                      }`}>
                        {formData.sensitivityNFEChecked && (
                          <Check className="w-5 h-5 text-white" />
                        )}
                      </div>
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">SS</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      name="sensitivitySS"
                      value={formData.sensitivitySS}
                      className="w-full min-w-0 px-2 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                      placeholder="Auto"
                      readOnly
                    />
                    <label className="relative flex-shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        name="sensitivitySSChecked"
                        checked={formData.sensitivitySSChecked}
                        onChange={handleInputChange}
                        className="sr-only"
                      />
                      <div className={`w-9 h-9 border-2 rounded-lg flex items-center justify-center transition-all ${
                        formData.sensitivitySSChecked
                          ? 'bg-green-500 border-green-500 shadow-sm'
                          : 'bg-white border-gray-300 active:border-gray-400'
                      }`}>
                        {formData.sensitivitySSChecked && (
                          <Check className="w-5 h-5 text-white" />
                        )}
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Stop-system check (W202 and A185, from 17-12-2026) */}
            {stopCheckLabel(formData.identificationNo) && (
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                  {stopCheckLabel(formData.identificationNo)} <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2 max-w-xs" role="radiogroup" aria-label={stopCheckLabel(formData.identificationNo)}>
                  {(['Yes', 'No'] as const).map((opt) => {
                    const on = (formData.stopSystemFunctional || '') === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setFormData((prev) => ({ ...prev, stopSystemFunctional: opt }))}
                        className={`px-3 py-2.5 text-base font-semibold rounded-lg border-2 transition-colors ${
                          on
                            ? opt === 'Yes' ? 'bg-green-500 border-green-500 text-white' : 'bg-red-500 border-red-500 text-white'
                            : 'bg-white border-gray-300 text-gray-600 active:border-gray-400'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Corrective Actions */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Corrective Action (if not working)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    On Metal Detector
                  </label>
                  <textarea
                    name="correctiveActionOnDetector"
                    value={formData.correctiveActionOnDetector}
                    onChange={handleInputChange}
                    rows={2}
                    className="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                    placeholder="Action on detector"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    On Product Passed
                  </label>
                  <textarea
                    name="correctiveActionOnProduct"
                    value={formData.correctiveActionOnProduct}
                    onChange={handleInputChange}
                    rows={2}
                    className="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                    placeholder="Action on product"
                  />
                </div>
              </div>
            </div>

            {/* Checked & Verified — signature pickers (same UX as COA print) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SignaturePicker
                label="Checked By (Calibrated By)"
                value={formData.calibratedBy}
                onChange={(v) => setFormData((p) => ({ ...p, calibratedBy: v }))}
                options={CHECKED_BY_OPTIONS}
                roleHint="Quality Control Executive"
                required
                inputCls="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
                labelCls="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5"
              />
              <SignaturePicker
                label="Verified By"
                value={formData.verifiedBy}
                onChange={(v) => setFormData((p) => ({ ...p, verifiedBy: v }))}
                options={QC_VERIFIED_BY_OPTIONS}
                roleHint="Quality Manager"
                required
                inputCls="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
                labelCls="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5"
              />
            </div>

            {/* Remarks */}
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Remarks
              </label>
              <textarea
                name="remarks"
                value={formData.remarks}
                onChange={handleInputChange}
                rows={2}
                className="w-full px-3 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                placeholder="Additional remarks"
              />
            </div>

            {/* Action Buttons — pinned to the bottom while scrolling the form */}
            <div className="sticky bottom-0 z-10 flex gap-3 pt-3 pb-2 bg-white border-t border-gray-200 shadow-[0_-6px_16px_-8px_rgba(0,0,0,0.18)]">
              <button
                type="button"
                onClick={editingIndex !== null ? handleCancelEdit : () => router.push('/documentations/metaldetector')}
                className="flex-1 sm:flex-none px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 active:bg-gray-100 transition-colors"
              >
                {editingIndex !== null ? 'Cancel Edit' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isSavingEntry}
                className={`flex-1 sm:flex-none px-6 py-2.5 rounded-lg shadow-sm text-sm font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
                  editingIndex !== null
                    ? 'bg-amber-500 hover:bg-amber-600 active:bg-amber-700'
                    : 'bg-brand-500 hover:bg-brand-600 active:bg-brand-700'
                }`}
              >
                {isSavingEntry && <Loader2 className="w-4 h-4 animate-spin" />}
                {isSavingEntry
                  ? 'Saving...'
                  : editingIndex !== null
                  ? 'Update Row'
                  : '+ Add Row'}
              </button>
            </div>
          </form>
        </div>

        {records.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm sm:shadow-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-bold text-gray-900">
                Entries ({records.length})
              </h3>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-50 text-green-700">
                Saved in DB
              </span>
            </div>

            {/* Mobile card view */}
            <div className="sm:hidden divide-y divide-gray-100">
              {records.map((record, index) => (
                <div key={record.id || index} className={`px-4 py-3 space-y-2 ${editingIndex === index ? 'bg-amber-50' : ''}`}>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-gray-400">#{index + 1}</span>
                    <span className="text-sm font-semibold text-gray-900">{record.identificationNo}</span>
                    <span className="text-xs text-gray-500">{to12Hour(record.time)}</span>
                  </div>
                  <div className="text-sm text-gray-700">
                    {record.customerName} &middot; {record.productName}
                  </div>
                  <div className="text-xs text-gray-500">Batch: {record.batchLotNo}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-xs ${record.sensitivityFEChecked ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      FE: {record.sensitivityFE} {record.sensitivityFEChecked && <Check className="w-3 h-3" />}
                    </span>
                    <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-xs ${record.sensitivityNFEChecked ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      NFE: {record.sensitivityNFE} {record.sensitivityNFEChecked && <Check className="w-3 h-3" />}
                    </span>
                    <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-xs ${record.sensitivitySSChecked ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      SS: {record.sensitivitySS} {record.sensitivitySSChecked && <Check className="w-3 h-3" />}
                    </span>
                    {stopCheckLabel(record.identificationNo) && record.stopSystemFunctional && (
                      <span
                        title={stopCheckLabel(record.identificationNo)}
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs ${record.stopSystemFunctional === 'Yes' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
                      >
                        Stop: {record.stopSystemFunctional}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">
                    By: {record.calibratedBy} &middot; Verified: {record.verifiedBy}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleEditEntry(index)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-blue-600 bg-blue-50 active:bg-blue-100 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    {!shortcutsBlocked && (
                    <button
                      onClick={() => handleRecreateEntry(index)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-brand-600 bg-brand-50 active:bg-brand-100 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" /> Recreate
                    </button>
                    )}
                    <button
                      onClick={() => handleDeleteEntry(index)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-red-600 bg-red-50 active:bg-red-100 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table view */}
            <div className="hidden sm:block px-4 py-2">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID No.</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Batch/Lot</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sensitivities</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" title="Conveyor Stop Mechanism / System Interlock Functional">Stop System</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Calibrated</th>
                      <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Verified</th>
                      <th className="px-2 py-1.5 text-right text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {records.map((record, index) => (
                      <tr key={record.id || index} className={editingIndex === index ? 'bg-amber-50' : 'hover:bg-gray-50'}>
                        <td className="px-2 py-1.5 text-sm text-gray-900">{to12Hour(record.time)}</td>
                        <td className="px-2 py-1.5 text-sm font-medium text-gray-900">{record.identificationNo}</td>
                        <td className="px-2 py-1.5 text-sm text-gray-900">{record.customerName}</td>
                        <td className="px-2 py-1.5 text-sm text-gray-900">{record.productName}</td>
                        <td className="px-2 py-1.5 text-sm text-gray-900">{record.batchLotNo}</td>
                        <td className="px-2 py-1.5 text-sm text-gray-900">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1">
                              <span>FE: {record.sensitivityFE}</span>
                              {record.sensitivityFEChecked && <Check className="w-3 h-3 text-green-500" />}
                            </div>
                            <div className="flex items-center gap-1">
                              <span>NFE: {record.sensitivityNFE}</span>
                              {record.sensitivityNFEChecked && <Check className="w-3 h-3 text-green-500" />}
                            </div>
                            <div className="flex items-center gap-1">
                              <span>SS: {record.sensitivitySS}</span>
                              {record.sensitivitySSChecked && <Check className="w-3 h-3 text-green-500" />}
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-1.5 text-sm text-gray-900" title={stopCheckLabel(record.identificationNo)}>
                          {stopCheckLabel(record.identificationNo) ? (record.stopSystemFunctional || '—') : ''}
                        </td>
                        <td className="px-2 py-1.5 text-sm text-gray-900">{record.calibratedBy}</td>
                        <td className="px-2 py-1.5 text-sm text-gray-900">{record.verifiedBy}</td>
                        <td className="px-2 py-1.5 text-sm whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEditEntry(index)}
                              title="Edit this entry"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-blue-600 hover:bg-blue-50 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            {!shortcutsBlocked && (
                            <button
                              onClick={() => handleRecreateEntry(index)}
                              title="Recreate: copy this entry into the form"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-brand-600 hover:bg-brand-50 transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" /> Recreate
                            </button>
                            )}
                            <button
                              onClick={() => handleDeleteEntry(index)}
                              title="Delete this entry"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Save Data Button */}
        {records.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm sm:shadow-lg border border-gray-200 p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                  Ready to Save {records.length} Record{records.length > 1 ? 's' : ''}
                </h3>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  All entries are saved in DB. Click to finalize and mark as complete.
                </p>
              </div>
              <button
                onClick={handleFinalizeRecord}
                disabled={isFinalizing}
                className="w-full sm:w-auto px-6 py-3 bg-brand-500 hover:bg-brand-600 active:bg-brand-700 text-white font-semibold rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 text-base disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isFinalizing && <Loader2 className="w-4 h-4 animate-spin" />}
                {isFinalizing ? 'Saving...' : 'Save Data'}
              </button>
            </div>
          </div>
        )}
        {/* Cancel Confirmation Modal */}
        {showCancelConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-5 space-y-4">
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-gray-900">Cancel Pending Record?</h3>
                <p className="text-sm text-gray-600">
                  This will permanently delete the pending record <span className="font-semibold text-orange-700">{batchId}</span>. This action cannot be undone.
                </p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowCancelConfirm(false)}
                  disabled={isCancelling}
                  className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 active:bg-gray-100 transition-colors"
                >
                  Go Back
                </button>
                <button
                  onClick={handleCancelPendingRecord}
                  disabled={isCancelling}
                  className="flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isCancelling && <Loader2 className="w-4 h-4 animate-spin" />}
                  {isCancelling ? 'Cancelling...' : 'Yes, Cancel'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
