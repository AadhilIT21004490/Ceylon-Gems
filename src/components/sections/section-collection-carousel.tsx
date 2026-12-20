'use client'

import NextPrevButtons from '@/components/next-prev-btns'
import { useCarouselArrowButtons } from '@/hooks/use-carousel-arrow-buttons'
import type { GemGroup } from '@/lib/home-gems'
import type { EmblaOptionsType } from 'embla-carousel'
import useEmblaCarousel from 'embla-carousel-react'
import { useState } from 'react'
import { Button } from '../button'
import CarouselProducts from '../carousel-products'
import { Divider } from '../divider'
import { Heading } from '../heading'
import { Text } from '../text'

interface SectionCollectionCarouselProps {
  emblaOptions?: EmblaOptionsType
  className?: string
  sectonTitle?: string
  groups: GemGroup[]
}

const SectionCollectionCarousel = ({
  emblaOptions = {
    slidesToScroll: 'auto',
  },
  className,
  sectonTitle = 'Find your own <span data-slot="italic">unique stone,</span> and thousands <br /> of Variety.',
  groups,
}: SectionCollectionCarouselProps) => {
  // Tạo ref để truy cập các phương thức của carousel
  const [emblaRef, emblaApi] = useEmblaCarousel(emblaOptions)
  const [groupSelected, setGroupSelected] = useState<string>(groups[0]?.handle || '')
  const { prevBtnDisabled, nextBtnDisabled, onPrevButtonClick, onNextButtonClick } = useCarouselArrowButtons(emblaApi)

  return (
    <div className={className}>
      <div className="flex flex-col justify-between gap-8 lg:flex-row">
        <div className="flex-2/3">
          <Heading className="max-w-2xl" bigger dangerouslySetInnerHTML={{ __html: sectonTitle || '' }} />
        </div>

        <div className="flex-1/3">
          <Text>get 15% discount on your first order!</Text>
          <Button outline href={'/collections/page-style-2/all'} className="mt-4">
            SHOP NOW
          </Button>
        </div>

        <Divider className="block lg:hidden" />
      </div>

      <div className="mt-20 flex flex-wrap items-center justify-between gap-5">
        <div className="flex flex-wrap gap-2">
          {groups.map((group) => (
            <Button
              key={group.handle}
              onClick={() => setGroupSelected(group.handle)}
              // @ts-ignore
              outline={groupSelected !== group.handle}
            >
              {group.title}
            </Button>
          ))}
        </div>

        <NextPrevButtons
          className="ms-auto xl:ms-0"
          onNextClick={onNextButtonClick}
          onPrevClick={onPrevButtonClick}
          nextBtnDisabled={nextBtnDisabled}
          prevBtnDisabled={prevBtnDisabled}
        />
      </div>

      <CarouselProducts
        className="mt-10"
        emblaRef={emblaRef}
        products={groups.find((group) => group.handle === groupSelected)?.products ?? []}
      />
    </div>
  )
}

export default SectionCollectionCarousel
