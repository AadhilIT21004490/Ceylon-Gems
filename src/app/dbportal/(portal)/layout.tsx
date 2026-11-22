import { Logo } from '@/app/logo'
import { getAdminClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { signOut } from '../actions'

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  // The middleware already guards these routes; this is a second check in case it is bypassed.
  const admin = await getAdminClient()
  if (!admin) redirect('/dbportal/login')

  return (
    <>
      <header className="bg-cyprus text-sand">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
          <Link href="/dbportal" className="flex items-center gap-3">
            <Logo className="h-7" />
            <span className="hidden text-xs tracking-widest text-sand/70 uppercase sm:inline">Admin</span>
          </Link>
          <nav className="flex gap-1 text-sm">
            <Link href="/dbportal" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Inventory
            </Link>
            <Link href="/dbportal/add" className="rounded-full px-3 py-1.5 hover:bg-white/10">
              Add stone
            </Link>
          </nav>
          <div className="ms-auto flex items-center gap-3 text-sm">
            <span className="hidden text-sand/70 md:inline">{admin.email}</span>
            <form action={signOut}>
              <button type="submit" className="rounded-full border border-sand/30 px-4 py-1.5 hover:bg-white/10">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </>
  )
}
