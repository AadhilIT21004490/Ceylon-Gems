import clsx from 'clsx'
import Image from 'next/image'

const SOURCES = {
  // White, for the dark green header and photos. Trimmed from nlogo.png, which has a wide empty border.
  light: '/images/fashion/logo-white.png',
  // Green, for white or pale backgrounds. Trimmed from nlogoc.png.
  color: '/images/fashion/logo-color.png',
}

export function Logo({ className, variant = 'light' }: { className?: string; variant?: keyof typeof SOURCES }) {
  return (
    <Image
      src={SOURCES[variant]}
      alt="Ceylon Lueur"
      width={1600}
      height={398}
      priority
      className={clsx('w-auto', !/(^|\s)h-/.test(className ?? '') && 'h-8', className)}
    />
  )
}
