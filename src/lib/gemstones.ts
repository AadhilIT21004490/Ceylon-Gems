// Shared by the admin portal's browser code and its server actions.
// Keep this file free of server-only imports.

export const GEMSTONE_TYPES = [
  'Ruby',
  'Blue Sapphire',
  'Pink Sapphire',
  'Yellow Sapphire',
  'Padparadscha Sapphire',
  'White Sapphire',
  'Emerald',
  'Diamond',
  'Alexandrite',
  'Spinel',
  'Garnet',
  'Tsavorite Garnet',
  'Tourmaline',
  'Paraiba Tourmaline',
  'Aquamarine',
  'Topaz',
  'Blue Topaz',
  'Imperial Topaz',
  'Amethyst',
  'Citrine',
  'Peridot',
  'Tanzanite',
  'Zircon',
  'Opal',
  'Morganite',
  'Kunzite',
  'Chrysoberyl',
  "Cat's Eye",
  'Moonstone',
  'Turquoise',
  'Lapis Lazuli',
  'Jade',
  'Pearl',
  'Other',
] as const

export const SHAPE_CUTS = [
  'Round',
  'Oval',
  'Cushion',
  'Emerald Cut',
  'Pear',
  'Princess',
  'Marquise',
  'Radiant',
  'Asscher',
  'Heart',
  'Baguette',
  'Trillion',
  'Cabochon',
  'Octagon',
  'Square',
  'Briolette',
  'Rough / Uncut',
  'Other',
] as const

export const CLARITY_GRADES = [
  'IF (Internally Flawless)',
  'Loupe Clean',
  'VVS1 - VVS2 (Very Very Slightly Included)',
  'VS1 - VS2 (Very Slightly Included)',
  'SI1 - SI2 (Slightly Included)',
  'I1 - I3 (Included)',
  'Eye Clean',
  'Translucent',
  'Opaque',
] as const

export const TREATMENT_STATUSES = [
  'Unheated / Untreated (Natural)',
  'Heated Only',
  'Oil / Resin Filled (Minor)',
  'Oil / Resin Filled (Moderate/Significant)',
  'Irradiated',
  'Diffusion Treated',
  'Fracture Filled / Glass Filled',
  'Dyed',
  'Bleached',
  'Coated',
  'Synthetic / Lab-Created',
  'Unknown / Not Tested',
] as const

export const AVAILABILITY_STATUSES = ['In Stock', 'Reserved', 'Sold Out', 'Made to Order'] as const

export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number]

export const MEDIA_BUCKET = 'gemstone-media'

export interface Gemstone {
  id: string
  sku: string
  gemstone_type: string
  shape_cut: string
  carat_weight: number
  color_hue: string
  dimensions_mm: string
  clarity_grade: string
  treatment_status: string
  origin_country: string
  certificate_report_url: string | null
  price_usd: number | null
  stock_qty: number
  availability_status: AvailabilityStatus
  image_data: string | null
  is_visible: boolean
  created_at: string
  updated_at: string
}

/** The fields an admin can write. `sku` is optional: the database generates one when it is left out. */
export interface GemstoneInput {
  sku?: string
  gemstone_type: string
  shape_cut: string
  carat_weight: number
  color_hue: string
  dimensions_mm: string
  clarity_grade: string
  treatment_status: string
  origin_country: string
  certificate_report_url: string | null
  price_usd: number | null
  stock_qty: number
  availability_status: AvailabilityStatus
  image_data: string | null
  is_visible: boolean
}

export type FieldErrors = Partial<Record<keyof GemstoneInput, string>>

export type ParseResult = { ok: true; data: GemstoneInput } | { ok: false; errors: FieldErrors }

const str = (value: unknown) => (value === null || value === undefined ? '' : String(value).trim())

/** Finds the list entry that matches `value`, ignoring case and spacing, so imported spreadsheets are forgiving. */
export function matchOption<T extends string>(options: readonly T[], value: unknown): T | undefined {
  const key = str(value).toLowerCase().replace(/\s+/g, ' ')
  if (!key) return undefined
  return (
    options.find((option) => option.toLowerCase() === key) ??
    // Accept a short form such as "IF" or "VS1 - VS2" for the clarity grades.
    options.find((option) => option.toLowerCase().split(' (')[0] === key)
  )
}

/** Normalises "8.2 x 6.1 x 4" or "8.2*6.1*4" to "8.2 × 6.1 × 4". */
export function normaliseDimensions(value: unknown) {
  return str(value)
    .replace(/\s*mm\s*$/i, '')
    .split(/\s*[x×*]\s*/i)
    .filter(Boolean)
    .join(' × ')
}

export function splitDimensions(value: string | null | undefined): [string, string, string] {
  const [l = '', w = '', d = ''] = normaliseDimensions(value).split(' × ')
  return [l, w, d]
}

const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/**
 * Validates one gemstone from loosely typed input (form fields, spreadsheet cells).
 * Used in the browser for instant feedback and again on the server before anything is saved.
 */
export function parseGemstoneInput(raw: Record<string, unknown>, { requireImage = true } = {}): ParseResult {
  const errors: FieldErrors = {}

  const pick = <T extends string>(field: keyof GemstoneInput, options: readonly T[], label: string) => {
    const match = matchOption(options, raw[field])
    if (!match) errors[field] = str(raw[field]) ? `"${str(raw[field])}" is not a valid ${label}.` : `Choose a ${label}.`
    return match as T
  }

  const text = (field: keyof GemstoneInput, label: string, max = 120) => {
    const value = str(raw[field])
    if (!value) errors[field] = `${label} is required.`
    else if (value.length > max) errors[field] = `${label} must be ${max} characters or fewer.`
    return value
  }

  const optionalUrl = (field: keyof GemstoneInput, label: string) => {
    const value = str(raw[field])
    if (value && !isHttpUrl(value)) errors[field] = `${label} must be a full web address (https://…).`
    return value || null
  }

  const gemstone_type = pick('gemstone_type', GEMSTONE_TYPES, 'gemstone type')
  const shape_cut = pick('shape_cut', SHAPE_CUTS, 'shape / cut')
  const clarity_grade = pick('clarity_grade', CLARITY_GRADES, 'clarity grade')
  const treatment_status = pick('treatment_status', TREATMENT_STATUSES, 'treatment status')
  const availability_status = pick('availability_status', AVAILABILITY_STATUSES, 'availability status')

  const caratText = str(raw.carat_weight)
  const carat_weight = Number(caratText)
  if (!caratText) errors.carat_weight = 'Carat weight is required.'
  else if (!Number.isFinite(carat_weight) || carat_weight <= 0) errors.carat_weight = 'Carat weight must be above 0.'
  else if (carat_weight >= 10000) errors.carat_weight = 'Carat weight must be below 10,000.'

  const color_hue = text('color_hue', 'Color / hue')
  const origin_country = text('origin_country', 'Origin / country')

  const dimensions_mm = normaliseDimensions(raw.dimensions_mm)
  if (!dimensions_mm) errors.dimensions_mm = 'Dimensions are required.'
  else if (!/^\d+(\.\d+)?( × \d+(\.\d+)?){0,2}$/.test(dimensions_mm))
    errors.dimensions_mm = 'Use numbers in millimetres, e.g. 8.2 × 6.1 × 4.0.'

  const priceText = str(raw.price_usd).replace(/[$,\s]/g, '')
  let price_usd: number | null = null
  if (priceText) {
    price_usd = Number(priceText)
    if (!Number.isFinite(price_usd) || price_usd < 0) errors.price_usd = 'Price must be 0 or more.'
    else if (price_usd >= 1e8) errors.price_usd = 'Price is too large.'
  }

  const stockText = str(raw.stock_qty)
  const stock_qty = stockText === '' ? 1 : Number(stockText)
  if (!Number.isInteger(stock_qty) || stock_qty < 0) errors.stock_qty = 'Stock quantity must be a whole number, 0 or more.'

  const image_data = optionalUrl('image_data', 'Image link')
  if (requireImage && !image_data && !errors.image_data) errors.image_data = 'Add a photo of the stone.'
  const certificate_report_url = optionalUrl('certificate_report_url', 'Certificate link')

  const sku = str(raw.sku)
  if (sku && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(sku))
    errors.sku = 'SKU can use letters, numbers, dots, dashes and underscores (max 40).'

  const visible = raw.is_visible
  const is_visible = visible === undefined || visible === null || visible === '' ? true : !/^(false|0|no|off)$/i.test(str(visible))

  if (Object.keys(errors).length) return { ok: false, errors }

  return {
    ok: true,
    data: {
      ...(sku ? { sku } : {}),
      gemstone_type,
      shape_cut,
      carat_weight: Math.round(carat_weight * 100) / 100,
      color_hue,
      dimensions_mm,
      clarity_grade,
      treatment_status,
      origin_country,
      certificate_report_url,
      price_usd: price_usd === null ? null : Math.round(price_usd * 100) / 100,
      stock_qty,
      availability_status,
      image_data,
      is_visible,
    },
  }
}

export function gemstoneTitle(gem: Pick<Gemstone, 'carat_weight' | 'gemstone_type' | 'shape_cut'>) {
  return `${Number(gem.carat_weight).toFixed(2)} ct ${gem.gemstone_type} (${gem.shape_cut})`
}

export function formatUsd(value: number | null) {
  if (value === null || value === undefined) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))
}
