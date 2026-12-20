'use client'

import { formatPrice, TProductItem } from '@/data'
import clsx from 'clsx'
import Image from 'next/image'
import { Text, TextLink } from './text'

interface ProductCardProps {
  product: TProductItem
  className?: string
  imageRatio?: string
}

export default function ProductCardHorizontal({ product, className, imageRatio = 'aspect-[1/1]' }: ProductCardProps) {
  const { title, price, selected_options, featured_image, handle, images } = product

  // find the product color
  const color = selected_options.find((option) => option.name === 'Color')?.value
  // // find the product size
  const size = selected_options.find((option) => option.name === 'Size')?.value

  return (
    <div className={clsx('group/prd relative flex w-full justify-between', className)}>
      {/* Product Image */}
      <div className="flex gap-4">
        <div className={clsx('relative w-24', imageRatio)}>
          <Image
            src={images[0] || '/placeholder.webp'}
            alt={title}
            fill
            className="z-0 rounded-lg object-cover"
            sizes="6rem"
          />
        </div>

        {/* Product Info */}
        <div className="flex flex-col">
          <TextLink className="leading-tight sm:leading-6" href={`/products/${handle}`}>
            <span className="absolute inset-0"></span>
            {title}
          </TextLink>
          <Text className="mt-0.5 text-xs text-zinc-500">{color ?? size ?? ''}</Text>
          <Text className="mt-auto leading-tight sm:leading-6">{formatPrice(price)}</Text>
        </div>
      </div>
    </div>
  )
}
