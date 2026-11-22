import type { Metadata } from 'next'
import Link from 'next/link'
import { GemstoneForm } from '../../_components/gemstone-form'

export const metadata: Metadata = { title: 'Add stone' }

export default function AddGemstonePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/dbportal" className="text-sm text-zinc-600 hover:text-zinc-900">
        ← Inventory
      </Link>
      <h1 className="mt-2 mb-6 text-2xl font-semibold">Add stone</h1>
      <GemstoneForm />
    </div>
  )
}
