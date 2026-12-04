'use client'

// Process flowcharts (CFPLA.C2.FC.01–03), view only. Each chart is an SVG drawn
// from the controlled copy in "Flowcharts .xlsx" — to change one, revise the
// Excel and regenerate the SVG; nothing here can be edited from the app.
import { useEffect, useRef, useState } from 'react'
import { Workflow, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react'
import DashboardLayout from '@/components/layout/DashboardLayout'
import PageHeader from '@/components/ui/PageHeader'

interface Flowchart {
  docNo: string
  title: string
  tab: string
  file: string
  width: number
  height: number
  issueDate: string
  issueNo: string
  revisionDate: string
  revisionNo: string
}

const FLOWCHARTS: Flowchart[] = [
  {
    docNo: 'CFPLA.C2.FC.01',
    tab: 'Plain, Seasoned, Salting, Roasting & Makhana',
    title: 'Plain & Trial Mixes, Seasoned & Flavoured, Salting, Roasting & Makhana Ghee/Oil Seasoned Product Flowchart',
    file: '/flowcharts/flowchart-1.svg', width: 1368, height: 2352,
    issueDate: '04/08/2021', issueNo: '4', revisionDate: '11/03/2026', revisionNo: '3',
  },
  {
    docNo: 'CFPLA.C2.FC.02',
    tab: 'Bar Line',
    title: 'Flowchart Bar (Plain or Chocolate Enrobed, Draggies, Thandai, Stuffed Products With or W/o Chocolate)',
    file: '/flowcharts/flowchart-2.svg', width: 2184, height: 2709,
    issueDate: '04/08/2021', issueNo: '4', revisionDate: '25/10/2026', revisionNo: '3',
  },
  {
    docNo: 'CFPLA.C2.FC.03',
    tab: 'Blanched, Dicing, Slicing & Slivered',
    title: 'Flow Chart - Blanched Product, Dicing Process, Slicing Process and Slivered Process',
    file: '/flowcharts/flowchart-3.svg', width: 1250, height: 1880,
    issueDate: '15/11/2025', issueNo: '2', revisionDate: '11/03/2026', revisionNo: '3',
  },
]

const ZOOMS = [0.25, 0.35, 0.5, 0.65, 0.8, 1, 1.25, 1.5, 2]

export default function FlowchartsPage() {
  const [active, setActive] = useState(0)
  const [zoom, setZoom] = useState<number | 'fit'>('fit')
  const [boxWidth, setBoxWidth] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)
  const chart = FLOWCHARTS[active]

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBoxWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const fitScale = boxWidth ? Math.min(1, (boxWidth - 2) / chart.width) : 0.5
  const scale = zoom === 'fit' ? fitScale : zoom
  const step = (dir: 1 | -1) => {
    const i = ZOOMS.findIndex((z) => z >= scale - 0.001)
    const next = dir === 1 ? ZOOMS.find((z) => z > scale + 0.001) : [...ZOOMS].reverse().find((z) => z < scale - 0.001)
    setZoom(next ?? ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i))])
  }

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto">
        <PageHeader title="Flowcharts" subtitle="Process flowcharts — view only" icon={Workflow} />

        <div className="flex flex-wrap gap-2 mb-4" role="tablist">
          {FLOWCHARTS.map((f, i) => (
            <button
              key={f.docNo}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => { setActive(i); setZoom('fit') }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold text-left transition-colors ${
                i === active ? 'bg-brand-500 text-white shadow-soft' : 'bg-cream-200 text-ink-500 hover:bg-cream-300'
              }`}
            >
              <span className="block opacity-80">{f.docNo}</span>
              {f.tab}
            </button>
          ))}
        </div>

        <div className="surface-card overflow-hidden">
          {/* Document header, as on the controlled copy */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] border-b border-cream-300">
            <div className="p-4 md:border-r border-cream-300">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-400">Candor Foods Private Limited</p>
              <h2 className="text-sm sm:text-base font-bold text-ink-600 mt-1">{chart.title}</h2>
              <p className="text-xs font-semibold text-ink-400 mt-1">Document No.: {chart.docNo}</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 p-4 text-xs">
              <dt className="text-ink-400">Issue Date:</dt><dd className="font-semibold text-ink-600">{chart.issueDate}</dd>
              <dt className="text-ink-400">Issue No.:</dt><dd className="font-semibold text-ink-600">{chart.issueNo}</dd>
              <dt className="text-ink-400">Revision Date:</dt><dd className="font-semibold text-ink-600">{chart.revisionDate}</dd>
              <dt className="text-ink-400">Revision No.:</dt><dd className="font-semibold text-ink-600">{chart.revisionNo}</dd>
            </dl>
          </div>

          <div className="flex items-center justify-end gap-1 px-3 py-2 border-b border-cream-300 bg-cream-100/60">
            <button type="button" onClick={() => step(-1)} aria-label="Zoom out" className="p-2 rounded-lg hover:bg-cream-200 text-ink-500"><ZoomOut className="h-4 w-4" /></button>
            <span className="w-12 text-center text-xs font-semibold text-ink-500">{Math.round(scale * 100)}%</span>
            <button type="button" onClick={() => step(1)} aria-label="Zoom in" className="p-2 rounded-lg hover:bg-cream-200 text-ink-500"><ZoomIn className="h-4 w-4" /></button>
            <button type="button" onClick={() => setZoom('fit')} aria-label="Fit to width" className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-cream-200 text-xs font-semibold text-ink-500">
              <Maximize2 className="h-3.5 w-3.5" /> Fit
            </button>
          </div>

          <div ref={boxRef} className="overflow-auto bg-white max-h-[78vh]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={chart.file}
              src={chart.file}
              alt={`${chart.docNo} ${chart.title}`}
              width={Math.round(chart.width * scale)}
              height={Math.round(chart.height * scale)}
              draggable={false}
              className="block max-w-none select-none mx-auto"
              style={{ width: chart.width * scale, height: chart.height * scale }}
            />
          </div>

          <div className="flex justify-between gap-4 px-4 py-3 border-t border-cream-300 text-xs font-semibold text-ink-500">
            <span>Prepared By: FSTL</span>
            <span>Approved By: Head of BD</span>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
