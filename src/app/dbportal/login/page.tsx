import { Logo } from '@/app/logo'
import type { Metadata } from 'next'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Login' }

export default function LoginPage() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  )

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-zinc-950/5">
        <div className="bg-cyprus px-8 py-7">
          <Logo className="h-9" />
          <p className="mt-3 text-sm text-sand/80">Inventory admin</p>
        </div>
        <div className="px-8 py-8">
          <h1 className="text-lg font-semibold">Log in</h1>
          {configured ? (
            <LoginForm />
          ) : (
            <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Supabase is not configured yet. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to <code>.env.local</code>, then restart the server.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
