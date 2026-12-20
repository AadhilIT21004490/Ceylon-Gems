import type { TProductItem } from '@/data'
import { gemTypeFamily, slugify } from '@/gem-filters'
import { createClient } from '@supabase/supabase-js'
import { cache } from 'react'
import { MEDIA_BUCKET, type Gemstone } from './gemstones'
import { assertSupabaseEnv, supabaseKey, supabaseUrl } from './supabase/env'

// Prices are stored in USD and shown in AED. The dirham is pegged to the dollar at this rate.
const AED_PER_USD = 3.6725

const PAGE_SIZE = 1000 // Supabase returns at most 1,000 rows per request by default.

const NO_PHOTO = '/images/no-photo.svg'

// Colours are typed freely in the portal ("pigeon red", "vivid blue"), so look for the words that place them in a filter.
const COLOR_WORDS: [string, RegExp][] = [
  ['red', /\b(red|reddish|ruby|crimson|scarlet)\b/i],
  ['blue', /\b(blue|bluish|teal)\b/i],
  ['green', /\b(green|greenish|teal)\b/i],
  ['yellow', /\b(yellow|yellowish|golden|canary)\b/i],
  ['orange', /\b(orange|orangish|sunset|padparadscha)\b/i],
  ['pink', /\b(pink|pinkish|padparadscha)\b/i],
  ['purple', /\b(purple|purplish|violet|lavender)\b/i],
  ['colourless', /\b(colou?rless|white)\b/i],
  ['multi-color', /\b(multi|bi-?colou?r|parti)/i],
]

const ORIGINS: { value: string; label: string; pattern: RegExp }[] = [
  { value: 'ceylon', label: 'Ceylon (Sri Lanka)', pattern: /ceylon|sri\s*lanka/i },
  { value: 'burmese', label: 'Burma (Myanmar)', pattern: /burm|myanmar/i },
  { value: 'colombian', label: 'Colombia', pattern: /colombia/i },
  { value: 'zambian', label: 'Zambia', pattern: /zambia/i },
  { value: 'other', label: 'India', pattern: /^indian?$/i },
  { value: 'other', label: 'Tanzania', pattern: /^tanzanian?$/i },
]

const capitalise = (value: string) => value.replace(/(^|\s)\p{Ll}/gu, (letter) => letter.toUpperCase())

function treatmentFilter(status: string) {
  if (status.startsWith('Unheated')) return 'untreated'
  if (status.startsWith('Heated')) return 'heated'
  if (status.startsWith('Oil')) return 'oiled'
  if (status.startsWith('Diffusion')) return 'diffused'
  return 'other'
}

/** next/image only accepts hosts listed in next.config.mjs, so a link to any other site shows the placeholder instead. */
function photoUrl(url: string | null) {
  return url?.startsWith(`${supabaseUrl}/storage/v1/object/public/${MEDIA_BUCKET}/`) ? url : NO_PHOTO
}

function gemName({ shape_cut, gemstone_type }: Gemstone) {
  const shape = shape_cut === 'Other' ? '' : shape_cut === 'Rough / Uncut' ? 'Rough' : shape_cut
  const type = gemstone_type === 'Other' ? 'Gemstone' : gemstone_type
  return `${shape} ${type}`.trim()
}

function toProduct(row: Gemstone): TProductItem {
  const title = gemName(row)
  const carat = Number(row.carat_weight)
  const origin = ORIGINS.find(({ pattern }) => pattern.test(row.origin_country.trim()))
  const originLabel = origin?.label ?? capitalise(row.origin_country)
  const treatment = treatmentFilter(row.treatment_status)
  const image = { src: photoUrl(row.image_data), width: 1200, height: 1200, alt: `${title}, ${row.color_hue}` }

  return {
    id: row.id,
    title,
    handle: row.sku.toLowerCase(),
    vendor: row.gemstone_type === 'Other' ? 'Gemstone' : row.gemstone_type,
    tags: ['Gemstone'],
    // No price, or a price of 0, means "price on request".
    price: Number(row.price_usd) ? Math.round(Number(row.price_usd) * AED_PER_USD) : null,
    images: [image],
    featured_image: image,
    options: [],
    selected_options: [{ name: 'Color', value: row.color_hue }],
    collections: [{ title: 'Gemstones', id: 2004, handle: 'gemstones' }],
    availability: row.stock_qty === 0 && row.availability_status === 'In Stock' ? 'Sold Out' : row.availability_status,
    stockQty: row.stock_qty,
    certificateUrl: row.certificate_report_url,
    gem: {
      variety: slugify(row.gemstone_type),
      description: `${title} weighing ${carat.toFixed(2)} ct and measuring ${row.dimensions_mm} mm. Colour: ${row.color_hue}. Clarity: ${row.clarity_grade}. Origin: ${originLabel}. Treatment: ${row.treatment_status}.`,
      type: gemTypeFamily(row.gemstone_type),
      shape: slugify(row.shape_cut),
      shapeLabel: row.shape_cut,
      carat,
      color: COLOR_WORDS.filter(([, pattern]) => pattern.test(row.color_hue)).map(([value]) => value),
      colorLabel: row.color_hue,
      origin: [origin?.value ?? 'other'],
      originLabel,
      treatment,
      treatmentLabel: row.treatment_status,
      clarityLabel: row.clarity_grade,
      dimensions: `${row.dimensions_mm} mm`,
      sku: row.sku,
    },
  }
}

/** Every stone ticked "Show on website" in /dbportal, newest first. Read fresh on each request. */
export const getShopGems = cache(async (): Promise<TProductItem[]> => {
  assertSupabaseEnv()
  // Deliberately ignores the visitor's login, so admins see the same shop as everyone else.
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })

  const rows: Gemstone[] = []
  while (true) {
    const { data, error } = await supabase
      .from('gemstones')
      .select('*')
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .order('id')
      .range(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) throw new Error(`Could not load gemstones: ${error.message}`)
    rows.push(...(data as Gemstone[]))
    if (data.length < PAGE_SIZE) return rows.map(toProduct)
  }
})

export async function getShopGemByHandle(handle: string) {
  return (await getShopGems()).find((gem) => gem.handle === handle.toLowerCase())
}

// The portal records every other garnet simply as "Garnet", so pyrope and spessartine are told apart by colour.
const COLLECTION_RULES: Record<string, (gem: NonNullable<TProductItem['gem']>) => boolean> = {
  all: () => true,
  'blue-sapphire': (gem) => gem.variety === 'blue-sapphire',
  tsavorite: (gem) => gem.variety === 'tsavorite-garnet',
  'pyrope-garnet': (gem) => gem.variety === 'garnet' && gem.color.includes('red'),
  spessartine: (gem) => gem.variety === 'garnet' && gem.color.includes('orange'),
}

export async function getShopGemsByCollection(handle: string) {
  const belongs = COLLECTION_RULES[handle]
  if (!belongs) return []
  return (await getShopGems()).filter(({ gem }) => gem && belongs(gem))
}
