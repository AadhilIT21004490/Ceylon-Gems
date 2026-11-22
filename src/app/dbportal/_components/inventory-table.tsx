'use client'

import { Dialog, DialogActions, DialogDescription, DialogTitle } from '@/components/dialog'
import { AVAILABILITY_STATUSES, formatUsd, gemstoneTitle, type Gemstone } from '@/lib/gemstones'
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react'
import clsx from 'clsx'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { deleteGemstone, duplicateGemstone, setAvailability } from '../actions'
import { useQueryHref } from './use-query-href'

export type SortKey =
  | 'sku'
  | 'gemstone_type'
  | 'shape_cut'
  | 'carat_weight'
  | 'treatment_status'
  | 'price_usd'
  | 'stock_qty'
  | 'availability_status'
  | 'created_at'

const STATUS_STYLES: Record<string, string> = {
  'In Stock': 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  Reserved: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  'Sold Out': 'bg-zinc-100 text-zinc-700 ring-zinc-500/20',
  'Made to Order': 'bg-sky-50 text-sky-800 ring-sky-600/20',
}

const COLUMNS: { key: SortKey | null; label: string; className?: string }[] = [
  { key: null, label: 'Photo' },
  { key: 'sku', label: 'SKU' },
  { key: 'gemstone_type', label: 'Type' },
  { key: 'shape_cut', label: 'Shape / cut' },
  { key: 'carat_weight', label: 'Carat', className: 'text-right' },
  { key: 'treatment_status', label: 'Treatment' },
  { key: 'price_usd', label: 'Price', className: 'text-right' },
  { key: 'stock_qty', label: 'Stock', className: 'text-right' },
  { key: 'availability_status', label: 'Availability' },
  { key: null, label: 'Actions', className: 'text-right' },
]

export function InventoryTable({
  rows,
  sort,
  dir,
  filtered,
}: {
  rows: Gemstone[]
  sort: SortKey
  dir: 'asc' | 'desc'
  filtered: boolean
}) {
  const href = useQueryHref()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [toDelete, setToDelete] = useState<Gemstone | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const run = (action: () => Promise<{ ok: boolean; id?: string; message?: string }>, after?: (id?: string) => void) =>
    startTransition(async () => {
      setMessage(null)
      const result = await action()
      if (!result.ok) setMessage(result.message ?? 'Something went wrong.')
      else after?.(result.id)
    })

  if (!rows.length) {
    return (
      <div className="rounded-xl bg-white px-6 py-16 text-center ring-1 ring-zinc-950/5">
        <p className="font-medium">{filtered ? 'No stones match these filters.' : 'No stones yet.'}</p>
        <p className="mt-1 text-sm text-zinc-600">
          {filtered ? 'Try clearing a filter.' : 'Add your first stone, or import a spreadsheet.'}
        </p>
      </div>
    )
  }

  return (
    <>
      {message && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">
          {message}
        </p>
      )}
      <div className={clsx('overflow-x-auto rounded-xl bg-white ring-1 ring-zinc-950/5', pending && 'opacity-70')}>
        <table className="min-w-full text-sm">
          <thead className="border-b border-zinc-200 text-left text-xs tracking-wide text-zinc-500 uppercase">
            <tr>
              {COLUMNS.map((column) => {
                const active = column.key === sort
                const nextDir = active && dir === 'asc' ? 'desc' : 'asc'
                return (
                  <th
                    key={column.label}
                    scope="col"
                    className={clsx('px-3 py-3 font-medium whitespace-nowrap first:ps-4 last:pe-4', column.className)}
                    aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {column.key ? (
                      <Link
                        href={href({ sort: column.key, dir: nextDir, page: null })}
                        className={clsx('inline-flex items-center gap-1 hover:text-zinc-900', active && 'text-zinc-900')}
                      >
                        {column.label}
                        <span aria-hidden="true" className={active ? '' : 'invisible'}>
                          {dir === 'asc' ? '↑' : '↓'}
                        </span>
                      </Link>
                    ) : (
                      column.label
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {rows.map((gem) => (
              <tr key={gem.id} className="hover:bg-zinc-50/60">
                <td className="py-2 ps-4 pe-3">
                  {gem.image_data ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={gem.image_data} alt="" className="size-12 rounded-lg object-cover ring-1 ring-zinc-950/5" />
                  ) : (
                    <span className="flex size-12 items-center justify-center rounded-lg bg-zinc-100 text-[10px] text-zinc-500">
                      No photo
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 font-mono text-xs whitespace-nowrap">
                  {gem.sku}
                  {!gem.is_visible && <span className="ms-2 font-sans text-[10px] text-zinc-500 uppercase">Hidden</span>}
                </td>
                <td className="px-3 py-2 font-medium whitespace-nowrap">{gem.gemstone_type}</td>
                <td className="px-3 py-2 whitespace-nowrap">{gem.shape_cut}</td>
                <td className="px-3 py-2 text-right tabular-nums">{Number(gem.carat_weight).toFixed(2)}</td>
                <td className="max-w-48 truncate px-3 py-2" title={gem.treatment_status}>
                  {gem.treatment_status}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">{formatUsd(gem.price_usd)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{gem.stock_qty}</td>
                <td className="px-3 py-2">
                  <Menu>
                    <MenuButton
                      title="Change availability"
                      className={clsx(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
                        STATUS_STYLES[gem.availability_status]
                      )}
                    >
                      {gem.availability_status}
                      <span aria-hidden="true">▾</span>
                    </MenuButton>
                    <MenuItems
                      anchor="bottom start"
                      className="z-20 mt-1 min-w-40 rounded-lg bg-white p-1 text-sm shadow-lg ring-1 ring-zinc-950/10 focus:outline-none"
                    >
                      {AVAILABILITY_STATUSES.map((status) => (
                        <MenuItem key={status} disabled={status === gem.availability_status}>
                          <button
                            type="button"
                            onClick={() => run(() => setAvailability(gem.id, status))}
                            className="block w-full rounded-md px-3 py-1.5 text-left data-disabled:font-medium data-disabled:text-cyprus data-focus:bg-zinc-100"
                          >
                            {status}
                          </button>
                        </MenuItem>
                      ))}
                    </MenuItems>
                  </Menu>
                </td>
                <td className="py-2 ps-3 pe-4">
                  <div className="flex justify-end gap-1 text-xs font-medium">
                    <Link href={`/dbportal/edit/${gem.id}`} className="rounded-full px-2.5 py-1 text-cyprus hover:bg-cyprus/10">
                      Edit
                    </Link>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => duplicateGemstone(gem.id), (id) => router.push(`/dbportal/edit/${id}?duplicated=1`))}
                      className="rounded-full px-2.5 py-1 text-zinc-700 hover:bg-zinc-100"
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(gem)}
                      className="rounded-full px-2.5 py-1 text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DeleteDialog gem={toDelete} onClose={() => setToDelete(null)} />
    </>
  )
}

export function DeleteDialog({
  gem,
  onClose,
  onDeleted,
}: {
  gem: Pick<Gemstone, 'id' | 'sku' | 'carat_weight' | 'gemstone_type' | 'shape_cut'> | null
  onClose: () => void
  onDeleted?: () => void
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    if (pending) return
    setError(null)
    onClose()
  }

  return (
    <Dialog open={Boolean(gem)} onClose={close} size="md">
      <DialogTitle>Delete this stone?</DialogTitle>
      {gem && (
        <DialogDescription>
          <span className="font-medium text-zinc-900">{gemstoneTitle(gem)}</span>
          <span className="font-mono text-xs"> · {gem.sku}</span>
          <br />
          This permanently removes it from the website, along with its photo and certificate. It cannot be undone.
        </DialogDescription>
      )}
      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <DialogActions>
        <button type="button" onClick={close} className="rounded-full px-4 py-2 text-sm font-medium hover:bg-zinc-100">
          Cancel
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            gem &&
            startTransition(async () => {
              const result = await deleteGemstone(gem.id)
              if (!result.ok) return setError(result.message)
              setError(null)
              onClose()
              onDeleted?.()
            })
          }
          className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
        >
          {pending ? 'Deleting…' : 'Delete stone'}
        </button>
      </DialogActions>
    </Dialog>
  )
}
