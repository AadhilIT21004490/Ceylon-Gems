import AsideCategoryFilters from '@/components/aside-category-filters'
import Breadcrumb from '@/components/breadcrumb'
import { Divider } from '@/components/divider'
import { Heading } from '@/components/heading'
import ProductCard from '@/components/product-card'
import StarSvg from '@/components/star-svg'
import { Text } from '@/components/text'
import { getCollectionByHandle } from '@/data'
import { filterAndSortGems, getAvailableFilters } from '@/gem-filters'
import { cleanQuery, searchGems } from '@/gem-search'
import { getShopGemsByCollection } from '@/lib/shop-gems'
import { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import CategoryFilters1 from '../../category-filters-1'
import ProductSortDropdown from '../../product-sort-dropdown'

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const { handle } = await params
  const collection = await getCollectionByHandle(handle)
  if (!collection) {
    return {
      title: 'Collection not found',
      description: 'The collection you are looking for does not exist.',
    }
  }
  const { title, description } = collection
  return { title, description }
}

export default async function Collection({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { handle } = await params
  const collection = await getCollectionByHandle(handle)
  if (!collection) {
    return redirect('/collections/page-style-2/all')
  }
  const gems = await getShopGemsByCollection(handle).catch((error) => {
    console.error(error)
    return null
  })
  const selection = await searchParams
  const query = cleanQuery(selection.q)
  const found = searchGems(gems ?? [], query)
  const products = filterAndSortGems(found, selection)
  const filters = getAvailableFilters(found)
  const breadcrumbs = [{ id: 1, name: 'Home', href: '/' }]

  return (
    <div className="container">
      <div>
        <Breadcrumb breadcrumbs={breadcrumbs} currentPage={collection.title} className="py-3.5" />

        <Divider />

        <main className="">
          <div className="flex flex-col items-center py-14 text-center lg:py-20">
            <StarSvg />
            <Heading bigger level={1} className="mt-5">
              <span data-slot="dim">{query ? 'Results for' : 'Explore'}</span>
              <br />
              <span data-slot="italic" className={query ? 'break-words' : 'underline'}>
                {query ? `“${query}”` : collection.title}
              </span>
            </Heading>
            {query ? (
              <Link
                href={`/collections/page-style-2/${handle}`}
                className="mt-5 text-sm text-zinc-900 uppercase underline"
              >
                Clear search
              </Link>
            ) : (
              <Text className="mt-5 max-w-xl">{collection.description}</Text>
            )}
          </div>

          <div className="flex justify-between gap-4">
            <Text>
              {products.length} {products.length === 1 ? 'stone' : 'stones'}
            </Text>
            <ProductSortDropdown align="right" />
          </div>

          <Divider className="mt-5" />

          <div className="pt-10 pb-16 sm:pt-12 sm:pb-24">
            <div className="lg:grid lg:grid-cols-3 lg:gap-x-8 xl:grid-cols-4">
              <CategoryFilters1 filters={filters} />

              <section aria-labelledby="product-heading" className="mt-6 lg:col-span-2 lg:mt-0 xl:col-span-3">
                <h2 id="product-heading" className="sr-only">
                  Products
                </h2>

                {products.length ? (
                  <div className="grid grid-cols-1 gap-y-4 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 lg:gap-x-7 xl:grid-cols-3">
                    {products.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                ) : (
                  <div className="py-16 text-center">
                    <Text className="font-medium">
                      {!gems
                        ? 'We could not load our gemstones'
                        : query && !found.length
                          ? `No stones match “${query}”`
                          : gems.length
                            ? 'No stones match your filters'
                            : 'No stones here right now'}
                    </Text>
                    <Text className="mt-2 text-zinc-500">
                      {!gems
                        ? 'Please refresh the page in a moment.'
                        : query && !found.length
                          ? 'Check the spelling, or try a type, colour, shape, origin or SKU.'
                          : gems.length
                            ? 'Try removing a filter to see more gemstones.'
                            : 'Please check back soon, or browse all gemstones.'}
                    </Text>
                  </div>
                )}
              </section>
            </div>
          </div>
        </main>
      </div>

      <Divider />

      <AsideCategoryFilters filters={filters} />
    </div>
  )
}
