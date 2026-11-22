'use client'

import Link from 'next/link'
import { useQueryHref } from './use-query-href'

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
}: {
  page: number
  pageCount: number
  total: number
  pageSize: number
}) {
  const href = useQueryHref()
  if (!total) return null

  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  const linkClass = 'rounded-full border border-zinc-300 bg-white px-4 py-1.5 hover:bg-zinc-100'
  const disabledClass = 'rounded-full border border-zinc-200 px-4 py-1.5 text-zinc-400'

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 text-sm text-zinc-600">
      <p>
        Showing {first}–{last} of {total}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={href({ page: page - 1 === 1 ? null : page - 1 })} className={linkClass}>
            Previous
          </Link>
        ) : (
          <span className={disabledClass}>Previous</span>
        )}
        <span className="self-center tabular-nums">
          Page {page} of {pageCount}
        </span>
        {page < pageCount ? (
          <Link href={href({ page: page + 1 })} className={linkClass}>
            Next
          </Link>
        ) : (
          <span className={disabledClass}>Next</span>
        )}
      </div>
    </nav>
  )
}
