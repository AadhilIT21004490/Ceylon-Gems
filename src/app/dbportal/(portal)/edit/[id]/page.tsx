import { gemstoneTitle, type Gemstone } from '@/lib/gemstones'
import { getAdminClient } from '@/lib/supabase/server'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { GemstoneForm } from '../../../_components/gemstone-form'

export const metadata: Metadata = { title: 'Edit stone' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditGemstonePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  if (!UUID.test(id)) notFound()

  const admin = await getAdminClient()
  if (!admin) redirect('/dbportal/login')

  const { data: gem } = await admin.supabase.from('gemstones').select('*').eq('id', id).maybeSingle<Gemstone>()
  if (!gem) notFound()

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dbportal" className="text-sm text-zinc-600 hover:text-zinc-900">
        ← Inventory
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{gemstoneTitle(gem)}</h1>
      <p className="mt-1 mb-6 font-mono text-xs text-zinc-500">{gem.sku}</p>
      {query.duplicated && (
        <p className="mb-6 rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-900">
          This is a copy of another stone, with a new SKU. Update the details that differ, then save.
        </p>
      )}
      <GemstoneForm key={gem.updated_at} gem={gem} />
    </div>
  )
}
