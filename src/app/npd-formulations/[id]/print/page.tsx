'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'

import ModuleGuard from '@/components/ModuleGuard'
import { SpecificationCheckbox, useSpecificationShown } from '@/components/npd/SpecificationOption'
import { useFormulation } from '@/components/npd/useFormulation'
import { PrintFrame, cell, tbl, td, th } from '@/components/print/ControlledPrint'
import {
  BASE_PATH,
  MODULE_CODE,
  customerHref,
  finalisedFirst,
  formatDate,
  totalOf,
  trialLabel,
  type Formulation,
} from '@/lib/api/npdFormulations'

/** A4 sheet of every trial, the finalised one marked and on top. */
export default function FormulationPrintPage() {
  return (
    <ModuleGuard module={MODULE_CODE}>
      <Suspense fallback={null}>
        <FormulationPrint />
      </Suspense>
    </ModuleGuard>
  )
}

function FormulationPrint() {
  const { formulation: f, error } = useFormulation()
  const showSpec = useSpecificationShown()
  const fromAll = useSearchParams().get('from') === 'all'

  return (
    <PrintFrame
      loading={!f && !error}
      record={f}
      backHref={fromAll ? `${BASE_PATH}?view=all` : f ? customerHref(f.customer_name) : BASE_PATH}
      options={<SpecificationCheckbox />}
      summary={f ? `${f.item_name} · ${f.customer_name}` : ''}
    >
      {f && <Sheet f={f} showSpec={showSpec} />}
    </PrintFrame>
  )
}

const label: React.CSSProperties = { ...cell, width: '24%', fontWeight: 'bold', background: '#f2f2f2' }

function Sheet({ f, showSpec }: { f: Formulation; showSpec: boolean }) {
  return (
    <>
      {/* Otherwise the frame's inline shadow prints as a grey band, and so does a
          message still showing from the records, such as "Excel file downloaded". */}
      <style>{`
        @media print {
          .print\\:shadow-none { box-shadow: none !important; }
          [data-rht-toaster] { display: none !important; }
        }
      `}</style>
      <table style={tbl}>
        <tbody>
          <tr>
            <td style={{ ...cell, width: '24%', textAlign: 'center' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/candor-logo.jpg" alt="Candor Foods" style={{ width: '85px', display: 'inline-block' }} />
            </td>
            <td style={{ ...cell, textAlign: 'center', fontSize: '16px', fontWeight: 'bold' }}>NPD Formulation</td>
          </tr>
          <tr>
            <td style={label}>Customer Name</td>
            <td style={cell}>{f.customer_name}</td>
          </tr>
          <tr>
            <td style={label}>Item Name</td>
            <td style={cell}>{f.item_name}</td>
          </tr>
          <tr>
            <td style={label}>Last Updated</td>
            <td style={cell}>{formatDate(f.updated_at)}</td>
          </tr>
        </tbody>
      </table>

      {finalisedFirst(f.trials).map((t) => (
        <div key={t.trial} style={{ marginTop: '16px' }}>
          <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '5px', breakAfter: 'avoid' }}>
            {trialLabel(t)}
          </div>
          <table style={tbl}>
            <thead>
              <tr>
                <th style={{ ...th, width: '8%' }}>Sr. No.</th>
                <th style={{ ...th, width: showSpec ? '40%' : undefined }}>Ingredient</th>
                <th style={{ ...th, width: '18%' }}>Composition %</th>
                {showSpec && <th style={th}>Specification</th>}
              </tr>
            </thead>
            <tbody>
              {t.ingredients.map((r, i) => (
                <tr key={i}>
                  <td style={{ ...td, textAlign: 'center' }}>{i + 1}</td>
                  <td style={td}>{r.ingredient}</td>
                  <td style={{ ...td, textAlign: 'right' }}>{r.composition}%</td>
                  {showSpec && <td style={td}>{r.specification}</td>}
                </tr>
              ))}
              <tr style={{ fontWeight: 'bold' }}>
                <td style={cell} />
                <td style={cell}>Total</td>
                <td style={{ ...cell, textAlign: 'right' }}>{totalOf(t.ingredients)}%</td>
                {showSpec && <td style={cell} />}
              </tr>
            </tbody>
          </table>
        </div>
      ))}

      {f.process_note && (
        <div style={{ marginTop: '16px', fontSize: '11px' }}>
          <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: '5px', breakAfter: 'avoid' }}>Process Note</div>
          <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'break-word', lineHeight: 1.45 }}>{f.process_note}</div>
        </div>
      )}
    </>
  )
}
