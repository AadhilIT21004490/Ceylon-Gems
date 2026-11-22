'use server'

import {
  AVAILABILITY_STATUSES,
  MEDIA_BUCKET,
  parseGemstoneInput,
  type FieldErrors,
  type Gemstone,
  type GemstoneInput,
} from '@/lib/gemstones'
import { isAdminClaims, supabaseUrl } from '@/lib/supabase/env'
import { createClient, getAdminClient } from '@/lib/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

type ActionResult = { ok: true; id?: string } | { ok: false; message: string; errors?: FieldErrors }

const NOT_ALLOWED: ActionResult = { ok: false, message: 'Your session has expired. Please log in again.' }

function refresh() {
  revalidatePath('/dbportal', 'layout')
}

// ---------------------------------------------------------------------------
// Authentication
// ---------------------------------------------------------------------------

export async function signIn(_prev: { error: string } | null, formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!email || !password) return { error: 'Enter your email and password.' }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data.session) return { error: 'Incorrect email or password.' }

  const { data: claimsData } = await supabase.auth.getClaims()
  if (!isAdminClaims(claimsData?.claims)) {
    await supabase.auth.signOut()
    return { error: 'This account does not have admin access.' }
  }

  redirect('/dbportal')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/dbportal/login')
}

// ---------------------------------------------------------------------------
// Storage helpers
// ---------------------------------------------------------------------------

const publicPrefix = `${supabaseUrl}/storage/v1/object/public/${MEDIA_BUCKET}/`

function storagePath(url: string | null | undefined) {
  if (!url || !url.startsWith(publicPrefix)) return null
  return decodeURIComponent(url.slice(publicPrefix.length).split('?')[0])
}

/** Deletes files from the bucket unless another gemstone still uses them (duplicates share photos). */
async function removeUnusedFiles(supabase: SupabaseClient, urls: (string | null | undefined)[]) {
  const paths: string[] = []
  for (const url of new Set(urls)) {
    const path = storagePath(url)
    if (!path || !url) continue
    const { count } = await supabase
      .from('gemstones')
      .select('id', { count: 'exact', head: true })
      .or(`image_data.eq."${url}",certificate_report_url.eq."${url}"`)
    if (!count) paths.push(path)
  }
  if (paths.length) await supabase.storage.from(MEDIA_BUCKET).remove(paths)
}

/** Removes files uploaded by the form when saving then failed. Only paths inside the bucket are touched. */
export async function discardUploads(urls: string[]) {
  const admin = await getAdminClient()
  if (!admin) return
  await removeUnusedFiles(admin.supabase, urls)
}

function friendlyDbError(error: { code?: string; message: string }): ActionResult {
  if (error.code === '23505') return { ok: false, message: 'That SKU is already used by another stone.', errors: { sku: 'This SKU is already in use.' } }
  if (error.code === '42501')
    return {
      ok: false,
      message: `The database refused this change (${error.message}). Check that supabase/schema.sql has been run in full, including the GRANT statements.`,
    }
  return { ok: false, message: `Could not save: ${error.message}` }
}

// ---------------------------------------------------------------------------
// Create / update
// ---------------------------------------------------------------------------

export async function saveGemstone(id: string | null, raw: Record<string, unknown>): Promise<ActionResult> {
  const admin = await getAdminClient()
  if (!admin) return NOT_ALLOWED
  const { supabase } = admin

  const parsed = parseGemstoneInput(raw)
  if (!parsed.ok) return { ok: false, message: 'Please fix the highlighted fields.', errors: parsed.errors }

  // An empty SKU on an existing stone means "keep the current one".
  const data: Partial<GemstoneInput> = { ...parsed.data }

  if (!id) {
    const { data: row, error } = await supabase.from('gemstones').insert(data).select('id').single()
    if (error) return friendlyDbError(error)
    refresh()
    return { ok: true, id: row.id }
  }

  const { data: before, error: readError } = await supabase
    .from('gemstones')
    .select('image_data, certificate_report_url')
    .eq('id', id)
    .single()
  if (readError || !before) return { ok: false, message: 'This stone no longer exists.' }

  const { error } = await supabase.from('gemstones').update(data).eq('id', id)
  if (error) return friendlyDbError(error)

  // Clean up any photo or certificate that was replaced or removed.
  const replaced = [before.image_data, before.certificate_report_url].filter(
    (url) => url && url !== data.image_data && url !== data.certificate_report_url
  )
  await removeUnusedFiles(supabase, replaced)

  refresh()
  return { ok: true, id }
}

// ---------------------------------------------------------------------------
// Quick actions
// ---------------------------------------------------------------------------

export async function setAvailability(id: string, status: string): Promise<ActionResult> {
  const admin = await getAdminClient()
  if (!admin) return NOT_ALLOWED
  if (!AVAILABILITY_STATUSES.includes(status as Gemstone['availability_status']))
    return { ok: false, message: 'Unknown availability status.' }

  const { error } = await admin.supabase.from('gemstones').update({ availability_status: status }).eq('id', id)
  if (error) return friendlyDbError(error)
  refresh()
  return { ok: true, id }
}

export async function duplicateGemstone(id: string): Promise<ActionResult> {
  const admin = await getAdminClient()
  if (!admin) return NOT_ALLOWED
  const { supabase } = admin

  const { data: original, error: readError } = await supabase.from('gemstones').select('*').eq('id', id).single()
  if (readError || !original) return { ok: false, message: 'This stone no longer exists.' }

  // Copy everything except the identity fields; the database gives the copy a new id and SKU.
  const copy: Partial<Gemstone> = { ...(original as Gemstone) }
  delete copy.id
  delete copy.sku
  delete copy.created_at
  delete copy.updated_at
  const { data: row, error } = await supabase.from('gemstones').insert(copy).select('id').single()
  if (error) return friendlyDbError(error)

  refresh()
  return { ok: true, id: row.id }
}

export async function deleteGemstone(id: string): Promise<ActionResult> {
  const admin = await getAdminClient()
  if (!admin) return NOT_ALLOWED
  const { supabase } = admin

  const { data: row, error } = await supabase
    .from('gemstones')
    .delete()
    .eq('id', id)
    .select('image_data, certificate_report_url')
    .maybeSingle()
  if (error) return friendlyDbError(error)
  if (!row) return { ok: false, message: 'This stone was already deleted.' }

  await removeUnusedFiles(supabase, [row.image_data, row.certificate_report_url])

  refresh()
  return { ok: true }
}

// ---------------------------------------------------------------------------
// Spreadsheet import
// ---------------------------------------------------------------------------

export async function importGemstones(
  rows: Record<string, unknown>[]
): Promise<{ ok: true; inserted: number } | { ok: false; message: string }> {
  const admin = await getAdminClient()
  if (!admin) return { ok: false, message: 'Your session has expired. Please log in again.' }
  if (!rows.length) return { ok: false, message: 'The file has no rows to import.' }
  if (rows.length > 1000) return { ok: false, message: 'Import at most 1,000 rows at a time.' }

  const valid: GemstoneInput[] = []
  for (const [index, raw] of rows.entries()) {
    const parsed = parseGemstoneInput(raw, { requireImage: false })
    if (!parsed.ok) return { ok: false, message: `Row ${index + 2}: ${Object.values(parsed.errors)[0]}` }
    valid.push(parsed.data)
  }

  // A single insert either saves every row or none, so a failed import never leaves half a batch behind.
  const { error } = await admin.supabase.from('gemstones').insert(valid)
  if (error) {
    const result = friendlyDbError(error)
    return { ok: false, message: result.ok ? 'Import failed.' : result.message }
  }

  refresh()
  return { ok: true, inserted: valid.length }
}
