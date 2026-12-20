import type { TProductItem } from '@/data'

export const SEARCH_PATH = '/collections/page-style-2/all'

export function cleanQuery(value: string | string[] | undefined) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100)
}

/** Splits text into comparable words: lower case, no accents or apostrophes, "color" for "colour", "2.5 ct" for "2.5ct". */
const toWords = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/colour/g, 'color')
    .replace(/(\d)(ct|carats?)\b/g, '$1 $2')
    .split(/[^\p{L}\p{N}.]+/u)
    .map((word) => word.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean)

// "rubies" finds "ruby" and "sapphires" finds "sapphire".
const singular = (word: string) =>
  word.length > 4 && word.endsWith('ies') ? `${word.slice(0, -3)}y` : word.length > 3 ? word.replace(/s$/, '') : word

/**
 * Finds stones that match every word typed. Words match from their beginning, so "sapph" finds "Sapphire"
 * but "heated" does not find "Unheated".
 */
export function searchGems(products: TProductItem[], query: string) {
  const wanted = toWords(query).map(singular)
  if (!wanted.length) return query ? [] : products

  return products.filter(({ title, vendor, gem }) => {
    if (!gem) return false
    const words = toWords(
      [
        title,
        vendor,
        gem.sku,
        gem.type,
        gem.shapeLabel,
        gem.colorLabel,
        ...[gem.color].flat(),
        gem.originLabel,
        ...gem.origin,
        gem.treatmentLabel,
        gem.clarityLabel,
        `${gem.carat.toFixed(2)} ct carat`,
        'gem gemstone stone',
      ].join(' ')
    )
    return wanted.every((term) => words.some((word) => word.startsWith(term)))
  })
}
