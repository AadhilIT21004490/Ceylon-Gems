import { Logo } from '@/app/logo'
import type { TCollection } from '@/data'
import clsx from 'clsx'
import Link from 'next/link'
import { TextLink } from '../text'
import DropdownMenuPopover from './dropdown-menu-popover'
import HamburgerIconMenu from './hamburger-icon-menu'
import HeaderScrollWrapper from './header-scroll-wrapper'
import MegaMenuPopover, { MegaMenuPopoverProps } from './mega-menu-popover'
import SearchIconPopover from './search-icon-popover'

const stone_menu = [
  { name: 'All gemstones', href: '/collections/page-style-2/all' },
  { name: 'Blue sapphire', href: '/collections/page-style-2/all?color=blue&type=sapphire' },
  { name: 'Yellow sapphire', href: '/collections/page-style-2/all?color=yellow&type=sapphire' },
  { name: 'Diamond', href: '/collections/page-style-2/all?type=diamond' },
  { name: 'Padparadscha', href: '/collections/page-style-2/all?type=padparadscha' },
]
const company_menu = [
  { name: 'About us', href: '/about-us' },
  { name: 'Contact us', href: '/contact' },
  //{ name: 'Journal', href: '/blog' },
]
// The three pictures in the "View All" menu. Each handle is the shop page they open, with its filters.
const featuredCollections: TCollection[] = [
  { title: 'Blue Sapphire', handle: 'all?color=blue&type=sapphire', image: '/images/fashion/blue.jpg' },
  { title: 'Yellow Sapphire', handle: 'all?color=yellow&type=sapphire', image: '/images/fashion/yellow.jpg' },
  { title: 'Diamond', handle: 'all?type=diamond', image: '/images/fashion/diam.jpg' },
].map((item) => ({ ...item, id: item.handle, description: '', updatedAt: '', products: [] }))

const mega_menus = [
  {
    name: 'Gemstones',
    href: '#',
    chidren: stone_menu,
  },
  {
    name: 'Company',
    href: '#',
    chidren: [
      { name: 'About us', href: '/about-us' },
      { name: 'Contact us', href: '/contact' },
      { name: 'Journal', href: '/blog' },
    ],
  },
]

interface HeaderProps {
  className?: string
  hasBottomBorder?: boolean
  variant?: 'default' | 'bg-transparent-text-white'
  megamenuVariant?: MegaMenuPopoverProps['variant']
}

const Header = async ({ className, hasBottomBorder = true, variant = 'default', megamenuVariant }: HeaderProps) => {
  return (
    <HeaderScrollWrapper variant={variant}>
      <header className={clsx(className, 'group relative z-10 w-full')}>
        <nav aria-label="Global" className="container">
          <div
            className={clsx(
              'flex items-center justify-between py-6',
              variant === 'default'
                ? 'border-sand/15 has-[.bitpan-popover-full-panel]:border-cyprus/10'
                : 'border-white/20 has-[.bitpan-popover-full-panel]:border-cyprus/10',
              hasBottomBorder && 'border-b',
              !hasBottomBorder && 'has-[.bitpan-popover-full-panel]:border-b'
            )}
          >
            {/* LEFT LOGO */}
            <div className="flex lg:flex-1">
              <Link href="/" className="-m-1.5 p-1.5">
                <span className="sr-only">Ceylon Lueur</span>
                <Logo className="h-12" />
              </Link>
            </div>

            {/* MAIN CENTER MENUS */}
            <div className="hidden lg:flex lg:gap-x-8">
              {/* DROPDOWN */}
              {/* <DropdownMenuPopover dropdownMenu={stone_menu}>Gemstones</DropdownMenuPopover> */}

              {/* MEGA MENU */}
              <MegaMenuPopover
                megamenu={mega_menus}
                rightImage={{
                  src: '/images/fashion/blue.jpg',
                  alt: 'Blue sapphire',
                }}
                featuredCollections={featuredCollections}
                variant={megamenuVariant}
              >
                View All
              </MegaMenuPopover>

              {/* TEXT LINKS */}
              <TextLink href="/collections/page-style-2/all">Shop</TextLink>
              <DropdownMenuPopover dropdownMenu={company_menu}>About us</DropdownMenuPopover>
            </div>

            {/* RIGHT ICON BUTTONS */}
            <div className="flex flex-1 justify-end gap-x-2.5 md:gap-x-4 xl:gap-x-5">
              {/* HAMBURGER MENU */}
              <HamburgerIconMenu />

              {/* SEARCH  */}
              <SearchIconPopover />

              {/* USER - DROPDOWN */}
              {/* <UserIconPopover /> */}
            </div>
          </div>
        </nav>
      </header>
    </HeaderScrollWrapper>
  )
}

export default Header
