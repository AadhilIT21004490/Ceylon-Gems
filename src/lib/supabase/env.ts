export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
// Supabase now calls this the "publishable" key; older projects call it the "anon" key. Either works.
export const supabaseKey = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!

export function assertSupabaseEnv() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local (see .env.example).'
    )
  }
}

/** Admins are Supabase Auth users whose app_metadata.role is "admin" (see supabase/schema.sql). */
export function isAdminClaims(claims: Record<string, unknown> | null | undefined) {
  const appMetadata = claims?.app_metadata as { role?: unknown } | undefined
  return appMetadata?.role === 'admin'
}
