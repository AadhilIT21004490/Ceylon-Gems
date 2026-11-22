import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { assertSupabaseEnv, isAdminClaims, supabaseKey, supabaseUrl } from './env'

export async function createClient() {
  // Reading cookies first marks the calling route as dynamic, so it is never prerendered at build time.
  const cookieStore = await cookies()
  assertSupabaseEnv()

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The middleware refreshes the session, so this is safe to ignore.
        }
      },
    },
  })
}

/** Returns a Supabase client for the signed-in admin, or null when the request is not from an admin. */
export async function getAdminClient() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!isAdminClaims(data?.claims)) return null
  return { supabase, email: (data?.claims.email as string | undefined) ?? '' }
}
