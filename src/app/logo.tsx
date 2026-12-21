import clsx from 'clsx'
import Image from 'next/image'

const SOURCES = {
  // White, for the dark green header and photos
  light: '/images/fashion/wht.png',
  // Green with the coloured gem, for white or pale backgrounds
  color: '/images/fashion/clr.png',
}

export function Logo({ className, variant = 'light' }: { className?: string; variant?: keyof typeof SOURCES }) {
  return (
    <Image
      src={SOURCES[variant]}
      alt="Ceylon Lueur"
      width={256}
      height={64}
      priority
      className={clsx('w-auto', !/(^|\s)h-/.test(className ?? '') && 'h-8', className)}
    />
  )
}
