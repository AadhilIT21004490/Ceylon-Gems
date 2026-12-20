import { Divider } from '@/components/divider'
import FeatureSection2 from '@/components/sections/feature-section-2'
import FeatureSection3 from '@/components/sections/feature-section-3'
import HeroSection3 from '@/components/sections/hero-section-3'
import SectionCollectionCarousel from '@/components/sections/section-collection-carousel'
import SectionProductCarousel from '@/components/sections/section-product-carousel'
import { getHomeGems } from '@/lib/home-gems'
import { Metadata } from 'next'

// Stones are read from the database on every visit, so sold or hidden ones disappear straight away.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Natural Gemstones',
  description:
    'Discover natural gemstones at Ceylon Lueur, with carat, cut, origin and treatment listed for every stone.',
}

// Used only when there are too few stones with photos to fill the section.
const FALLBACK_GARNETS = ['/images/fashion/pyrope.jpg', '/images/fashion/tsavo.jpg', '/images/fashion/spess.jpg']
const FALLBACK_COLORS = ['/images/fashion/blue.jpg', ...FALLBACK_GARNETS]

export default async function Home() {
  const { groups, ceylon, abroad, colorPhotos, garnetPhotos } = await getHomeGems()

  return (
    <div>
      <HeroSection3 />

      {groups.length ? (
        <SectionCollectionCarousel className="container mt-20 sm:mt-28 lg:mt-28" groups={groups} />
      ) : null}

      {ceylon.length ? (
        <SectionProductCarousel
          className="container mt-44"
          products={ceylon}
          collectionTitle="Ceylon Stones"
          collectionHandle="all?origin=ceylon"
          collectionDescription="Gemstones from Sri Lanka, an island treasured for its stones for centuries."
        />
      ) : null}

      {abroad.length ? (
        <SectionProductCarousel
          className="container mt-36"
          products={abroad}
          collectionTitle="Abroad Stones"
          collectionHandle="all?origin=burmese,colombian,zambian,other"
          collectionDescription="Remarkable gemstones sourced from around the world to complement our collection."
        />
      ) : null}

      <FeatureSection2
        className="container mt-20 sm:mt-28 lg:mt-32"
        variant="up"
        heading={`Every Stone Is <span data-slot="italic">Chosen</span> With <span data-slot="italic">Care</span>`}
        faqs={[
          {
            question: 'Authenticity You Can Trust',
            answer:
              'Every gemstone is inspected before it is listed, and we clearly describe its type, origin and any known treatments.',
          },
          {
            question: 'Colour, Clarity & Cut',
            answer:
              'We look for lively colour, good clarity and a well-proportioned cut that brings out the natural brilliance of each stone.',
          },
          {
            question: 'Rooted in Ceylon Heritage',
            answer:
              'Sri Lanka, once known as Ceylon, has been celebrated for its gemstones for centuries. That heritage guides every stone we offer.',
          },
          {
            question: 'Careful Packing & Delivery',
            answer: 'Each stone is securely packed and carefully handled so it reaches you in perfect condition.',
          },
        ]}
        image={{
          src: '/images/fashion/tsavo.jpg',
          width: 1995,
          height: 1995,
          alt: 'Green tsavorite gemstone held in tweezers',
        }}
      />

      <div className="container mt-24 sm:mt-28 lg:mt-40">
        <Divider />
      </div>

      <FeatureSection3
        className="mt-20 sm:mt-28 lg:mt-32"
        heading={`Explore our rare gemstones, shaped by nature and chosen for their <span data-slot="italic">timeless beauty.</span>`}
        collection1={{
          title: 'A world of <br /><span data-slot="italic">colour.</span>',
          desciption: 'No two stones share quite the same colour. Find the one that speaks to you.',
          images: colorPhotos.length > 1 ? colorPhotos : FALLBACK_COLORS,
        }}
        collection2={{
          title: 'The Garnet <br /> <span data-slot="italic">family.</span>',
          desciption: 'Garnet comes in far more than red. Explore the shades in our collection.',
          images: garnetPhotos.length > 1 ? garnetPhotos : FALLBACK_GARNETS,
        }}
      />
    </div>
  )
}
