import {
  AVAILABILITY_STATUSES,
  GEMSTONE_TYPES,
  SHAPE_CUTS,
  TREATMENT_STATUSES,
  type Gemstone,
} from '@/lib/gemstones'
import { getAdminClient } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ImportButton } from '../_components/import-button'
import { InventoryFilters } from '../_components/inventory-filters'
import { InventoryTable, type SortKey } from '../_components/inventory-table'
import { Pagination } from '../_components/pagination'

export const metadata: Metadata = { title: 'Inventory' }

const PAGE_SIZE = 20
const SORT_KEYS: SortKey[] = [
  'sku',
  'gemstone_type',
  'shape_cut',
  'carat_weight',
  'treatment_status',
  'price_usd',
  'stock_qty',
  'availability_status',
  'created_at',
]

type SearchParams = Promise<Record<string, string | string[] | undefined>>

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

export default async function InventoryPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const admin = await getAdminClient()
  if (!admin) redirect('/dbportal/login')
  const { supabase } = admin

  const q = one(params.q).trim()
  const type = one(params.type)
  const shape = one(params.shape)
  const treatment = one(params.treatment)
  const status = one(params.status)
  const sort = (SORT_KEYS.includes(one(params.sort) as SortKey) ? one(params.sort) : 'created_at') as SortKey
  const dir = one(params.dir) === 'asc' ? 'asc' : one(params.dir) === 'desc' ? 'desc' : sort === 'created_at' ? 'desc' : 'asc'
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1)

  let query = supabase.from('gemstones').select('*', { count: 'exact' })
  if (type) query = query.eq('gemstone_type', type)
  if (shape) query = query.eq('shape_cut', shape)
  if (treatment) query = query.eq('treatment_status', treatment)
  if (status) query = query.eq('availability_status', status)
  if (q) {
    // Strip characters that have meaning in PostgREST filter syntax.
    const term = q.replace(/[,()"*%\\]/g, ' ').trim()
    if (term) query = query.or(`color_hue.ilike.*${term}*,origin_country.ilike.*${term}*,sku.ilike.*${term}*`)
  }
  query = query.order(sort, { ascending: dir === 'asc', nullsFirst: false })
  if (sort !== 'created_at') query = query.order('created_at', { ascending: false })

  const from = (page - 1) * PAGE_SIZE
  const [{ data: rows, count, error }, { data: kpiRows }] = await Promise.all([
    query.range(from, from + PAGE_SIZE - 1),
    supabase.from('gemstones').select('availability_status, carat_weight, stock_qty'),
  ])

  const all = kpiRows ?? []
  const kpis = [
    { label: 'Total stones', value: all.length.toLocaleString() },
    { label: 'In stock', value: all.filter((r) => r.availability_status === 'In Stock').length.toLocaleString() },
    {
      label: 'Reserved / sold',
      value: `${all.filter((r) => r.availability_status === 'Reserved').length} / ${all.filter((r) => r.availability_status === 'Sold Out').length}`,
    },
    {
      label: 'Total carat weight',
      value: `${all.reduce((sum, r) => sum + Number(r.carat_weight), 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} ct`,
    },
  ]

  const total = count ?? 0
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const filtered = Boolean(q || type || shape || treatment || status)

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Inventory</h1>
          <p className="mt-1 text-sm text-zinc-600">Stones you add here appear on the website.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ImportButton />
          <Link
            href="/dbportal/add"
            className="rounded-full bg-cyprus px-5 py-2.5 text-sm font-medium text-sand hover:bg-cyprus/90"
          >
            + Add stone
          </Link>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl bg-white p-4 ring-1 ring-zinc-950/5">
            <dt className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{kpi.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{kpi.value}</dd>
          </div>
        ))}
      </dl>

      <InventoryFilters
        values={{ q, type, shape, treatment, status }}
        options={{
          type: GEMSTONE_TYPES,
          shape: SHAPE_CUTS,
          treatment: TREATMENT_STATUSES,
          status: AVAILABILITY_STATUSES,
        }}
      />

      {error ? (
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Could not load the inventory: {error.message}. Check that supabase/schema.sql has been run.
        </p>
      ) : (
        <>
          <InventoryTable rows={(rows ?? []) as Gemstone[]} sort={sort} dir={dir} filtered={filtered} />
          <Pagination page={page} pageCount={pageCount} total={total} pageSize={PAGE_SIZE} />
        </>
      )}
    </div>
  )
}
