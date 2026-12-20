import type { TProductItem } from '@/data'
import { GEMSTONE_TYPES, SHAPE_CUTS } from '@/lib/gemstones'

type GemFilterOption = { value: string; label: string; min?: number; max?: number }
export type GemFilter = { id: string; name: string; options: GemFilterOption[] }

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// "Blue Sapphire" and "Pink Sapphire" are both found under "Sapphire".
const FAMILIES = ['Sapphire', 'Garnet', 'Tourmaline', 'Topaz']
const familyName = (type: string) => FAMILIES.find((family) => type.endsWith(family)) ?? type

export const gemTypeFamily = (type: string) => slugify(familyName(type))

const toOptions = (labels: readonly string[]) =>
  [...new Set(labels)].map((label) => ({ value: slugify(label), label }))

export const gemFilters: GemFilter[] = [
  {
    id: 'type',
    name: 'Gemstone Type',
    options: toOptions(GEMSTONE_TYPES.map(familyName)),
  },
  {
    id: 'price',
    name: 'Price Range',
    options: [
      { value: 'under-1000', label: 'Under AED 1,000', max: 1000 },
      { value: '1000-5000', label: 'AED 1,000 – AED 5,000', min: 1000, max: 5000 },
      { value: '5000-20000', label: 'AED 5,000 – AED 20,000', min: 5000, max: 20000 },
      { value: 'over-20000', label: 'AED 20,000+', min: 20000 },
    ],
  },
  {
    id: 'shape',
    name: 'Shape / Cut',
    options: toOptions(SHAPE_CUTS),
  },
  {
    id: 'carat',
    name: 'Carat Weight',
    options: [
      { value: 'under-1', label: 'Under 1ct', max: 1 },
      { value: '1-2', label: '1 – 2ct', min: 1, max: 2 },
      { value: '2-5', label: '2 – 5ct', min: 2, max: 5 },
      { value: 'over-5', label: '5ct+', min: 5 },
    ],
  },
  {
    id: 'color',
    name: 'Color',
    options: [
      { value: 'red', label: 'Red' },
      { value: 'blue', label: 'Blue' },
      { value: 'green', label: 'Green' },
      { value: 'yellow', label: 'Yellow' },
      { value: 'orange', label: 'Orange' },
      { value: 'pink', label: 'Pink' },
      { value: 'purple', label: 'Purple' },
      { value: 'colourless', label: 'Colourless / White' },
      { value: 'multi-color', label: 'Multi-color' },
    ],
  },
  {
    id: 'origin',
    name: 'Origin / Locality',
    options: [
      { value: 'burmese', label: 'Burmese' },
      { value: 'ceylon', label: 'Ceylon (Sri Lankan)' },
      { value: 'colombian', label: 'Colombian' },
      { value: 'zambian', label: 'Zambian' },
      { value: 'other', label: 'Other Origins' },
    ],
  },
  {
    id: 'treatment',
    name: 'Treatment Status',
    options: [
      { value: 'untreated', label: 'Untreated / No Treatment' },
      { value: 'heated', label: 'Heated' },
      { value: 'oiled', label: 'Oiled' },
      { value: 'diffused', label: 'Diffused' },
      { value: 'other', label: 'Other / Not Tested' },
    ],
  },
]

export const gemSortOptions = [
  { value: '', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'carat-desc', label: 'Carat: High to Low' },
]

const inRange = (value: number, { min = 0, max = Infinity }: GemFilterOption) => value >= min && value < max

function matches(product: TProductItem, filterId: string, option: GemFilterOption) {
  const gem = product.gem
  if (!gem) return false

  switch (filterId) {
    case 'type':
      return gem.type === option.value
    case 'price':
      return product.price !== null && inRange(product.price, option)
    case 'shape':
      return gem.shape === option.value
    case 'carat':
      return inRange(gem.carat, option)
    case 'color':
      return [gem.color].flat().includes(option.value)
    case 'origin':
      return gem.origin.includes(option.value)
    case 'treatment':
      return gem.treatment === option.value
    default:
      return false
  }
}

/** Keeps only the options that at least one of these stones matches, so shoppers never tick a box that finds nothing. */
export function getAvailableFilters(products: TProductItem[]) {
  return gemFilters
    .map((filter) => ({
      ...filter,
      options: filter.options.filter((option) => products.some((product) => matches(product, filter.id, option))),
    }))
    .filter((filter) => filter.options.length)
}

type SearchParams = Record<string, string | string[] | undefined>

// Options within a filter widen the results; separate filters narrow them.
export function filterAndSortGems(products: TProductItem[], searchParams: SearchParams) {
  const result = gemFilters.reduce((remaining, filter) => {
    const selected = String(searchParams[filter.id] ?? '').split(',')
    const options = filter.options.filter((option) => selected.includes(option.value))
    if (!options.length) return remaining
    return remaining.filter((product) => options.some((option) => matches(product, filter.id, option)))
  }, products)

  // Stones without a price go last in both price orders.
  switch (searchParams.sort) {
    case 'price-asc':
      return [...result].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity) || 0)
    case 'price-desc':
      return [...result].sort((a, b) => (b.price ?? -1) - (a.price ?? -1))
    case 'carat-desc':
      return [...result].sort((a, b) => (b.gem?.carat ?? 0) - (a.gem?.carat ?? 0))
    default:
      return result
  }
}
