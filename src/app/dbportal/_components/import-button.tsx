'use client'

import { Dialog, DialogActions, DialogDescription, DialogTitle } from '@/components/dialog'
import { parseGemstoneInput, type GemstoneInput } from '@/lib/gemstones'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { importGemstones } from '../actions'

/** Spreadsheet columns, in template order. Several spellings are accepted for each. */
const COLUMNS: { key: keyof GemstoneInput; title: string; aliases: string[]; example: string }[] = [
  { key: 'sku', title: 'SKU', aliases: ['id', 'stockno', 'stocknumber'], example: '' },
  { key: 'gemstone_type', title: 'Gemstone Type', aliases: ['type', 'gemstone', 'stone'], example: 'Blue Sapphire' },
  { key: 'shape_cut', title: 'Shape / Cut', aliases: ['shape', 'cut'], example: 'Oval' },
  { key: 'carat_weight', title: 'Carat Weight (ct)', aliases: ['carat', 'carats', 'weight', 'ct'], example: '2.15' },
  { key: 'color_hue', title: 'Color / Hue', aliases: ['color', 'colour', 'hue', 'colourhue'], example: 'Cornflower blue' },
  { key: 'dimensions_mm', title: 'Dimensions (L x W x D mm)', aliases: ['dimensions', 'size', 'measurements'], example: '8.2 x 6.1 x 4.0' },
  { key: 'clarity_grade', title: 'Clarity Grade', aliases: ['clarity'], example: 'Eye Clean' },
  { key: 'treatment_status', title: 'Treatment Status', aliases: ['treatment'], example: 'Heated Only' },
  { key: 'origin_country', title: 'Origin / Country', aliases: ['origin', 'country'], example: 'Sri Lanka' },
  { key: 'price_usd', title: 'Price (USD)', aliases: ['price', 'priceusd'], example: '1850' },
  { key: 'stock_qty', title: 'Stock Qty', aliases: ['stock', 'qty', 'quantity'], example: '1' },
  { key: 'availability_status', title: 'Availability Status', aliases: ['availability', 'status'], example: 'In Stock' },
  { key: 'image_data', title: 'Image URL', aliases: ['image', 'imagelink', 'imagefilenamelink', 'photo'], example: '' },
  { key: 'certificate_report_url', title: 'Certificate URL', aliases: ['certificate', 'certificatereport', 'report'], example: '' },
]

const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const columnFor = (header: string) => {
  const key = squash(header)
  return COLUMNS.find((c) => squash(c.title) === key || squash(c.key) === key || c.aliases.includes(key))?.key
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, newlines inside quotes). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') (field += '"'), i++
      else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === ',') row.push(field), (field = '')
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(field), rows.push(row), (row = []), (field = '')
    } else field += char
  }
  if (field || row.length) row.push(field), rows.push(row)
  return rows
}

async function readRows(file: File): Promise<unknown[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv((await file.text()).replace(/^﻿/, ''))
  const { readSheet } = await import('read-excel-file/browser')
  return readSheet(file)
}

function downloadTemplate() {
  const escape = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
  const csv = [COLUMNS.map((c) => c.title), COLUMNS.map((c) => c.example)].map((r) => r.map(escape).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: 'ceylon-lueur-gemstones-template.csv' })
  link.click()
  URL.revokeObjectURL(url)
}

type Preview = {
  fileName: string
  rows: Record<string, unknown>[]
  problems: { row: number; message: string }[]
  unknownColumns: string[]
}

export function ImportButton() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const reset = () => {
    setPreview(null)
    setError(null)
    setDone(null)
  }

  async function handleFile(file: File | undefined) {
    reset()
    if (!file) return
    try {
      const [header = [], ...body] = await readRows(file)
      const headers = header.map((cell) => String(cell ?? '').trim())
      const keys = headers.map(columnFor)
      const missing = COLUMNS.filter((c) => !['sku', 'image_data', 'certificate_report_url', 'price_usd', 'stock_qty'].includes(c.key)).filter(
        (c) => !keys.includes(c.key)
      )
      if (missing.length) {
        setError(`Missing columns: ${missing.map((c) => c.title).join(', ')}. Download the template to see the expected layout.`)
        return
      }

      const rows: Record<string, unknown>[] = []
      const problems: Preview['problems'] = []
      body.forEach((cells, index) => {
        if (cells.every((cell) => cell === null || String(cell).trim() === '')) return
        const raw: Record<string, unknown> = {}
        keys.forEach((key, column) => key && (raw[key] = cells[column]))
        const parsed = parseGemstoneInput(raw, { requireImage: false })
        if (parsed.ok) rows.push(raw)
        else problems.push({ row: index + 2, message: Object.values(parsed.errors).join(' ') })
      })

      if (!rows.length && !problems.length) setError('The file has no data rows.')
      else
        setPreview({
          fileName: file.name,
          rows,
          problems,
          unknownColumns: headers.filter((h, i) => h && !keys[i]),
        })
    } catch {
      setError('Could not read this file. Use .xlsx or .csv.')
    }
  }

  function handleImport() {
    if (!preview) return
    startTransition(async () => {
      const result = await importGemstones(preview.rows)
      if (!result.ok) return setError(result.message)
      setPreview(null)
      setDone(`Imported ${result.inserted} stone${result.inserted === 1 ? '' : 's'}.`)
      router.refresh()
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (reset(), setOpen(true))}
        className="rounded-full border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium hover:bg-zinc-100"
      >
        Import Excel
      </button>

      <Dialog open={open} onClose={() => !pending && setOpen(false)} size="xl">
        <DialogTitle>Import stones from a spreadsheet</DialogTitle>
        <DialogDescription>
          Upload an .xlsx or .csv file with one stone per row. The first row must hold the column names.{' '}
          <button type="button" onClick={downloadTemplate} className="font-medium text-cyprus underline underline-offset-2">
            Download the template
          </button>
          .
        </DialogDescription>
        <p className="mt-2 text-sm text-zinc-500">
          Photos can&apos;t go in a spreadsheet: add an image link, or edit each stone afterwards to upload its photo.
        </p>

        <input
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          onChange={(e) => {
            handleFile(e.target.files?.[0])
            e.target.value = ''
          }}
          className="mt-5 block w-full text-sm file:me-3 file:rounded-full file:border-0 file:bg-cyprus file:px-4 file:py-2 file:text-sm file:font-medium file:text-sand hover:file:bg-cyprus/90"
        />

        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {done && <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</p>}

        {preview && (
          <div className="mt-4 space-y-3 text-sm">
            <p>
              <span className="font-medium">{preview.fileName}</span>: {preview.rows.length} row
              {preview.rows.length === 1 ? '' : 's'} ready to import
              {preview.problems.length > 0 && (
                <span className="text-red-700">
                  , {preview.problems.length} with problems (fix them in the file and upload it again, or import the valid rows only)
                </span>
              )}
              .
            </p>
            {preview.unknownColumns.length > 0 && (
              <p className="text-zinc-500">Ignored columns: {preview.unknownColumns.join(', ')}</p>
            )}
            {preview.problems.length > 0 && (
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg bg-red-50 p-3 text-red-800">
                {preview.problems.map((problem) => (
                  <li key={problem.row}>
                    <span className="font-medium">Row {problem.row}:</span> {problem.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <DialogActions>
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={pending}
            className="rounded-full px-4 py-2 text-sm font-medium hover:bg-zinc-100"
          >
            {done ? 'Close' : 'Cancel'}
          </button>
          {preview && preview.rows.length > 0 && (
            <button
              type="button"
              onClick={handleImport}
              disabled={pending}
              className="rounded-full bg-cyprus px-4 py-2 text-sm font-medium text-sand hover:bg-cyprus/90 disabled:opacity-60"
            >
              {pending ? 'Importing…' : `Import ${preview.rows.length} stone${preview.rows.length === 1 ? '' : 's'}`}
            </button>
          )}
        </DialogActions>
      </Dialog>
    </>
  )
}
