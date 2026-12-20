'use client'

import { cleanQuery, SEARCH_PATH } from '@/gem-search'
import { CloseButton, Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useRouter } from 'next/navigation'
import type { FormEvent } from 'react'
import { Divider } from '../divider'

const SearchIconPopover = () => {
  const router = useRouter()

  const search = (event: FormEvent<HTMLFormElement>, close: () => void) => {
    event.preventDefault()
    const query = cleanQuery(String(new FormData(event.currentTarget).get('q') ?? ''))
    if (!query) return
    router.push(`${SEARCH_PATH}?${new URLSearchParams({ q: query })}`)
    close()
  }

  return (
    <Popover>
      <PopoverButton className="-m-2.5 flex cursor-pointer items-center justify-center rounded-md p-2.5 focus-visible:outline-0">
        <span className="sr-only">Search</span>
        <HugeiconsIcon icon={Search01Icon} size={24} color="currentColor" strokeWidth={1} />
      </PopoverButton>

      <PopoverPanel
        transition
        className="bitpan-popover-full-panel absolute inset-x-0 top-0 -z-10 bg-sand pt-[5.1rem] text-cyprus shadow-xl transition data-closed:-translate-y-1 data-closed:opacity-0 data-enter:duration-200 data-enter:ease-out data-leave:duration-100 data-leave:ease-in dark:bg-zinc-800 dark:text-zinc-100"
      >
        {({ close }) => (
          <div className="container flex justify-center py-4">
            <form
              role="search"
              action={SEARCH_PATH}
              onSubmit={(event) => search(event, close)}
              className="flex w-full max-w-xl flex-col"
            >
              <div className="flex w-full items-center">
                <button type="submit" className="-m-2.5 shrink-0 cursor-pointer p-2.5">
                  <span className="sr-only">Search</span>
                  <HugeiconsIcon icon={Search01Icon} size={26} color="currentColor" strokeWidth={1} />
                </button>
                <input
                  data-autofocus
                  autoFocus
                  type="text"
                  enterKeyHint="search"
                  maxLength={100}
                  placeholder="Try blue sapphire or CL-1001"
                  className="w-full !border-none px-4 py-2 text-sm/6 uppercase !ring-0 focus-visible:outline-none"
                  name="q"
                  aria-label="Search gemstones"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                />
                <CloseButton
                  type="button"
                  className="-m-2.5 inline-flex cursor-pointer items-center justify-center rounded-md p-2.5 transition-transform duration-300 hover:rotate-90"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={24} color="currentColor" strokeWidth={1} />
                  <span className="sr-only">Close search</span>
                </CloseButton>
              </div>
              <Divider className="my-4 block md:hidden" />
              <div className="block text-xs/6 text-zinc-500 uppercase md:hidden">
                Press{' '}
                <button
                  type="submit"
                  className="cursor-pointer rounded-sm bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-900"
                >
                  <kbd className="text-xs font-medium">Enter</kbd>
                </button>{' '}
                to search or{' '}
                <kbd className="rounded-sm bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-900">
                  <span className="text-xs font-medium">Esc</span>
                </kbd>{' '}
                to cancel
              </div>
            </form>
          </div>
        )}
      </PopoverPanel>
    </Popover>
  )
}

export default SearchIconPopover
