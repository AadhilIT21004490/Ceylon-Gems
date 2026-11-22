'use client'

import { useRouter } from 'next/navigation'
import { useRef } from 'react'
import { useQueryHref } from './use-query-href'

type FilterKey = 'type' | 'shape' | 'treatment' | 'status'

const LABELS: Record<FilterKey, string> = {
  type: 'All types',
  shape: 'All shapes',
  treatment: 'All treatments',
  status: 'All statuses',
}

export function InventoryFilters({
  values,
  options,
}: {
  values: Record<FilterKey | 'q', string>
  options: Record<FilterKey, readonly string[]>
}) {
  const router = useRouter()
  const href = useQueryHref()
  const searchRef = useRef<HTMLInputElement>(null)
  const active = Object.values(values).some(Boolean)

  const apply = (changes: Record<string, string>) => router.push(href({ ...changes, page: null }))

  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        apply({ q: searchRef.current?.value.trim() ?? '' })
      }}
    >
      <div className="flex min-w-60 flex-1">
        <input
          ref={searchRef}
          type="search"
          name="q"
          defaultValue={values.q}
          key={values.q}
          placeholder="Search colour, origin or SKU…"
          aria-label="Search"
          className="w-full rounded-s-full border border-zinc-300 bg-white px-4 py-2 text-sm focus:border-cyprus focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-e-full border border-s-0 border-zinc-300 bg-white px-4 text-sm font-medium hover:bg-zinc-100"
        >
          Search
        </button>
      </div>
      {(Object.keys(LABELS) as FilterKey[]).map((key) => (
        <select
          key={key}
          aria-label={LABELS[key]}
          value={values[key]}
          onChange={(e) => apply({ [key]: e.target.value })}
          className="max-w-56 rounded-full border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-cyprus focus:outline-none"
        >
          <option value="">{LABELS[key]}</option>
          {options[key].map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ))}
      {active && (
        <button
          type="button"
          onClick={() => router.push('/dbportal')}
          className="rounded-full px-3 py-2 text-sm text-zinc-600 underline-offset-2 hover:underline"
        >
          Clear
        </button>
      )}
    </form>
  )
}
