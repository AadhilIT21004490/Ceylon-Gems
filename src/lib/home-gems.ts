import type { TProductItem } from '@/data'
import { gemFilters } from '@/gem-filters'
import { getShopGems } from './shop-gems'

const MAX_PER_CAROUSEL = 12
const MAX_FEATURE_IMAGES = 6

export type GemGroup = { title: string; handle: string; products: TProductItem[] }

const typeOptions = gemFilters.find((filter) => filter.id === 'type')?.options ?? []

const photosOf = (gems: TProductItem[]) =>
  gems.flatMap(({ images }) => (images[0].src.startsWith('https://') ? [images[0].src] : [])).slice(0, MAX_FEATURE_IMAGES)

/** One stone per main colour, so the "world of colour" photos are as varied as the stock allows. */
function onePerColor(gems: TProductItem[]) {
  const seen = new Set<string>()
  return gems.filter(({ gem }) => {
    const color = [gem?.color ?? []].flat()[0]
    if (!color || seen.has(color)) return false
    seen.add(color)
    return true
  })
}

/** Everything the home page shows from the inventory. Sold stones are left out; if the database is down, so are the stones. */
export async function getHomeGems() {
  const all = await getShopGems().catch((error) => {
    console.error(error)
    return []
  })
  const gems = all.filter(({ availability }) => availability !== 'Sold Out')
  const isCeylon = ({ gem }: TProductItem) => gem?.origin.includes('ceylon') ?? false

  const groups: GemGroup[] = [
    { title: 'New arrivals', handle: 'new-arrivals', products: gems },
    ...typeOptions.map(({ label, value }) => ({
      title: label,
      handle: value,
      products: gems.filter(({ gem }) => gem?.type === value),
    })),
  ]
    .filter(({ products }) => products.length)
    .map((group) => ({ ...group, products: group.products.slice(0, MAX_PER_CAROUSEL) }))

  return {
    groups,
    ceylon: gems.filter(isCeylon).slice(0, MAX_PER_CAROUSEL),
    abroad: gems.filter((gem) => !isCeylon(gem)).slice(0, MAX_PER_CAROUSEL),
    colorPhotos: photosOf(onePerColor(gems)),
    garnetPhotos: photosOf(gems.filter(({ gem }) => gem?.type === 'garnet')),
  }
}
