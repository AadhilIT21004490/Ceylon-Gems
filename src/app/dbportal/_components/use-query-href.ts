'use client'

import { usePathname, useSearchParams } from 'next/navigation'

/** Builds a link to the current page with some query parameters changed (empty values are removed). */
export function useQueryHref() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  return (changes: Record<string, string | number | null>) => {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '') params.delete(key)
      else params.set(key, String(value))
    }
    const query = params.toString()
    return query ? `${pathname}?${query}` : pathname
  }
}
