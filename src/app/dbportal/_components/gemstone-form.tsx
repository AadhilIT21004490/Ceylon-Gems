'use client'

import {
  AVAILABILITY_STATUSES,
  CLARITY_GRADES,
  GEMSTONE_TYPES,
  MEDIA_BUCKET,
  SHAPE_CUTS,
  TREATMENT_STATUSES,
  parseGemstoneInput,
  splitDimensions,
  type FieldErrors,
  type Gemstone,
} from '@/lib/gemstones'
import { createClient } from '@/lib/supabase/client'
import clsx from 'clsx'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useState } from 'react'
import { discardUploads, saveGemstone } from '../actions'
import { DeleteDialog } from './inventory-table'

type TextField =
  | 'sku'
  | 'gemstone_type'
  | 'shape_cut'
  | 'carat_weight'
  | 'color_hue'
  | 'clarity_grade'
  | 'treatment_status'
  | 'origin_country'
  | 'price_usd'
  | 'stock_qty'
  | 'availability_status'

/** A photo or certificate: either the file already saved, a newly picked file, or nothing. */
type Media = { url: string | null; file: File | null; preview: string | null }

const MAX_INPUT_BYTES = 20 * 1024 * 1024
const MAX_PDF_BYTES = 10 * 1024 * 1024

const emptyValues: Record<TextField, string> = {
  sku: '',
  gemstone_type: '',
  shape_cut: '',
  carat_weight: '',
  color_hue: '',
  clarity_grade: '',
  treatment_status: '',
  origin_country: '',
  price_usd: '',
  stock_qty: '1',
  availability_status: 'In Stock',
}

function initialValues(gem?: Gemstone | null): Record<TextField, string> {
  if (!gem) return emptyValues
  return {
    sku: gem.sku,
    gemstone_type: gem.gemstone_type,
    shape_cut: gem.shape_cut,
    carat_weight: String(gem.carat_weight),
    color_hue: gem.color_hue,
    clarity_grade: gem.clarity_grade,
    treatment_status: gem.treatment_status,
    origin_country: gem.origin_country,
    price_usd: gem.price_usd === null ? '' : String(gem.price_usd),
    stock_qty: String(gem.stock_qty),
    availability_status: gem.availability_status,
  }
}

/** Shrinks large photos before upload so the website stays fast. Falls back to the original file. */
async function compressImage(file: File, maxSide: number): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

async function uploadMedia(file: File, folder: 'stones' | 'certificates') {
  const supabase = createClient()
  const isPdf = file.type === 'application/pdf'
  const body = isPdf ? file : await compressImage(file, folder === 'stones' ? 2000 : 2400)
  const ext = isPdf ? 'pdf' : body.type === 'image/webp' ? 'webp' : body.type === 'image/png' ? 'png' : 'jpg'
  const path = `${folder}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, body, {
    contentType: body.type || file.type,
    cacheControl: '31536000',
  })
  if (error) throw new Error(`Upload failed: ${error.message}`)
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl
}

export function GemstoneForm({ gem }: { gem?: Gemstone | null }) {
  const router = useRouter()
  const isEdit = Boolean(gem)

  const [values, setValues] = useState(() => initialValues(gem))
  const [dims, setDims] = useState(() => splitDimensions(gem?.dimensions_mm))
  const [isVisible, setIsVisible] = useState(gem?.is_visible ?? true)
  const [image, setImage] = useState<Media>({ url: gem?.image_data ?? null, file: null, preview: null })
  const [certificate, setCertificate] = useState<Media>({
    url: gem?.certificate_report_url ?? null,
    file: null,
    preview: null,
  })
  const [errors, setErrors] = useState<FieldErrors & { form?: string }>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Release object URLs used for previews.
  useEffect(() => () => void (image.preview && URL.revokeObjectURL(image.preview)), [image.preview])
  useEffect(() => () => void (certificate.preview && URL.revokeObjectURL(certificate.preview)), [certificate.preview])

  const set = (field: TextField, value: string) => {
    const next = { ...values, [field]: value }
    // FR-4.3: a stone with no stock left cannot be "In Stock" or "Reserved".
    if (field === 'stock_qty' && value.trim() !== '' && Number(value) === 0 && ['In Stock', 'Reserved'].includes(values.availability_status)) {
      next.availability_status = 'Sold Out'
      setNotice('Stock is 0, so availability was switched to Sold Out.')
    }
    setValues(next)
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const pickFile = (kind: 'image' | 'certificate', file: File | undefined) => {
    if (!file) return
    const setMedia = kind === 'image' ? setImage : setCertificate
    const allowPdf = kind === 'certificate'
    const isPdf = file.type === 'application/pdf'

    let error: string | undefined
    if (!file.type.startsWith('image/') && !(allowPdf && isPdf)) error = allowPdf ? 'Use a JPG, PNG, WebP or PDF file.' : 'Use a JPG, PNG or WebP image.'
    else if (isPdf && file.size > MAX_PDF_BYTES) error = 'PDFs must be 10 MB or smaller.'
    else if (file.size > MAX_INPUT_BYTES) error = 'Images must be 20 MB or smaller.'

    const field = kind === 'image' ? 'image_data' : 'certificate_report_url'
    setErrors((current) => ({ ...current, [field]: error }))
    if (error) return

    setMedia((current) => ({ ...current, file, preview: isPdf ? null : URL.createObjectURL(file) }))
  }

  const clearFile = (kind: 'image' | 'certificate') =>
    (kind === 'image' ? setImage : setCertificate)({ url: null, file: null, preview: null })

  const undoFile = (kind: 'image' | 'certificate') =>
    (kind === 'image' ? setImage : setCertificate)((current) => ({ ...current, file: null, preview: null }))

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErrors({})

    const raw = {
      ...values,
      dimensions_mm: dims.filter((d) => d.trim()).join(' × '),
      is_visible: isVisible,
      // A placeholder address stands in for a file that has not been uploaded yet.
      image_data: image.file ? 'https://pending.upload/image' : image.url,
      certificate_report_url: certificate.file ? 'https://pending.upload/certificate' : certificate.url,
    }

    // Check everything before uploading anything.
    const check = parseGemstoneInput(raw)
    if (!check.ok) {
      setErrors({ ...check.errors, form: 'Please fix the highlighted fields.' })
      document.querySelector('[data-invalid]')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    const uploaded: string[] = []
    try {
      if (image.file) {
        setSaving('Uploading photo…')
        raw.image_data = await uploadMedia(image.file, 'stones')
        uploaded.push(raw.image_data)
      }
      if (certificate.file) {
        setSaving('Uploading certificate…')
        raw.certificate_report_url = await uploadMedia(certificate.file, 'certificates')
        uploaded.push(raw.certificate_report_url)
      }

      setSaving('Saving…')
      const result = await saveGemstone(gem?.id ?? null, raw)
      if (!result.ok) {
        if (uploaded.length) await discardUploads(uploaded)
        setErrors({ ...result.errors, form: result.message })
        setSaving(null)
        return
      }
      router.push('/dbportal')
      router.refresh()
    } catch (error) {
      if (uploaded.length) await discardUploads(uploaded).catch(() => {})
      setErrors({ form: error instanceof Error ? error.message : 'Something went wrong. Please try again.' })
      setSaving(null)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      <Section title="Stone details">
        <SelectField label="Gemstone type" field="gemstone_type" options={GEMSTONE_TYPES} values={values} errors={errors} onChange={set} />
        <SelectField label="Shape / cut" field="shape_cut" options={SHAPE_CUTS} values={values} errors={errors} onChange={set} />
        <TextInput label="Carat weight (ct)" field="carat_weight" type="number" step="0.01" min="0.01" placeholder="e.g. 2.15" values={values} errors={errors} onChange={set} />
        <TextInput label="Color / hue" field="color_hue" placeholder="e.g. Cornflower blue" values={values} errors={errors} onChange={set} />

        <fieldset className="sm:col-span-2" data-invalid={errors.dimensions_mm ? '' : undefined}>
          <legend className="text-sm font-medium">Dimensions (mm)</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(['Length', 'Width', 'Depth'] as const).map((label, index) => (
              <label key={label} className="block">
                <span className="text-xs text-zinc-500">{label}</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={dims[index]}
                  onChange={(e) => {
                    const next = [...dims] as typeof dims
                    next[index] = e.target.value
                    setDims(next)
                    setErrors((current) => ({ ...current, dimensions_mm: undefined }))
                  }}
                  className={inputClass(Boolean(errors.dimensions_mm))}
                />
              </label>
            ))}
          </div>
          <FieldError message={errors.dimensions_mm} />
        </fieldset>

        <SelectField label="Clarity grade" field="clarity_grade" options={CLARITY_GRADES} values={values} errors={errors} onChange={set} />
        <SelectField label="Treatment status" field="treatment_status" options={TREATMENT_STATUSES} values={values} errors={errors} onChange={set} />
        <TextInput label="Origin / country" field="origin_country" placeholder="e.g. Sri Lanka" values={values} errors={errors} onChange={set} />
      </Section>

      <Section title="Price & stock">
        <TextInput label="Price (USD)" optional field="price_usd" type="number" step="0.01" min="0" placeholder="Leave empty for price on request" values={values} errors={errors} onChange={set} />
        <TextInput label="Stock quantity" field="stock_qty" type="number" step="1" min="0" values={values} errors={errors} onChange={set} />
        <div>
          <SelectField
            label="Availability status"
            field="availability_status"
            options={AVAILABILITY_STATUSES}
            values={values}
            errors={errors}
            onChange={(field, value) => {
              setNotice(null)
              set(field, value)
            }}
          />
          {notice && <p className="mt-2 text-xs text-amber-700">{notice}</p>}
        </div>
        <TextInput
          label="SKU"
          optional
          field="sku"
          placeholder={isEdit ? '' : 'Generated automatically, e.g. CL-1001'}
          values={values}
          errors={errors}
          onChange={set}
        />
        <label className="flex items-center gap-3 sm:col-span-2">
          <input type="checkbox" checked={isVisible} onChange={(e) => setIsVisible(e.target.checked)} className="size-4 accent-cyprus" />
          <span className="text-sm">
            <span className="font-medium">Show on website</span>
            <span className="text-zinc-500"> — untick to hide this stone without deleting it</span>
          </span>
        </label>
      </Section>

      <Section title="Photo & certificate">
        <MediaField
          label="Gemstone photo"
          accept="image/jpeg,image/png,image/webp"
          media={image}
          error={errors.image_data}
          hint="JPG, PNG or WebP. Large photos are resized automatically."
          onPick={(file) => pickFile('image', file)}
          onRemove={() => clearFile('image')}
          onUndo={() => undoFile('image')}
        />
        <MediaField
          label="Certificate report"
          optional
          accept="image/jpeg,image/png,image/webp,application/pdf"
          media={certificate}
          error={errors.certificate_report_url}
          hint="Image or PDF of the lab report."
          onPick={(file) => pickFile('certificate', file)}
          onRemove={() => clearFile('certificate')}
          onUndo={() => undoFile('certificate')}
        />
      </Section>

      {errors.form && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {errors.form}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-6">
        <button
          type="submit"
          disabled={Boolean(saving)}
          className="rounded-full bg-cyprus px-6 py-2.5 text-sm font-medium text-sand hover:bg-cyprus/90 disabled:opacity-60"
        >
          {saving ?? (isEdit ? 'Save changes' : 'Add stone')}
        </button>
        <Link href="/dbportal" className="rounded-full px-4 py-2.5 text-sm font-medium hover:bg-zinc-100">
          Cancel
        </Link>
        {gem && (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className="ms-auto rounded-full px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Delete stone
          </button>
        )}
      </div>

      {gem && (
        <DeleteDialog
          gem={deleting ? gem : null}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            router.push('/dbportal')
            router.refresh()
          }}
        />
      )}
    </form>
  )
}

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

const inputClass = (invalid: boolean) =>
  clsx(
    'mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2',
    invalid ? 'border-red-400 focus:ring-red-200' : 'border-zinc-300 focus:border-cyprus focus:ring-cyprus/15'
  )

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-white p-5 ring-1 ring-zinc-950/5 sm:p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function FieldError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1 text-xs text-red-600">
      {message}
    </p>
  )
}

function LabelText({ label, optional }: { label: string; optional?: boolean }) {
  return (
    <span className="text-sm font-medium">
      {label}
      {optional && <span className="font-normal text-zinc-500"> (optional)</span>}
    </span>
  )
}

type FieldProps = {
  label: string
  field: TextField
  values: Record<TextField, string>
  errors: FieldErrors
  onChange: (field: TextField, value: string) => void
  optional?: boolean
}

function TextInput({
  label,
  field,
  values,
  errors,
  onChange,
  optional,
  ...inputProps
}: FieldProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const errorId = useId()
  const error = errors[field]
  return (
    <label className="block" data-invalid={error ? '' : undefined}>
      <LabelText label={label} optional={optional} />
      <input
        {...inputProps}
        name={field}
        value={values[field]}
        onChange={(e) => onChange(field, e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={inputClass(Boolean(error))}
      />
      <FieldError id={errorId} message={error} />
    </label>
  )
}

function SelectField({ label, field, values, errors, onChange, options }: FieldProps & { options: readonly string[] }) {
  const errorId = useId()
  const error = errors[field]
  return (
    <label className="block" data-invalid={error ? '' : undefined}>
      <LabelText label={label} />
      <select
        name={field}
        value={values[field]}
        onChange={(e) => onChange(field, e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={inputClass(Boolean(error))}
      >
        <option value="" disabled>
          Choose…
        </option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <FieldError id={errorId} message={error} />
    </label>
  )
}

function MediaField({
  label,
  optional,
  accept,
  media,
  error,
  hint,
  onPick,
  onRemove,
  onUndo,
}: {
  label: string
  optional?: boolean
  accept: string
  media: Media
  error?: string
  hint: string
  onPick: (file: File | undefined) => void
  onRemove: () => void
  onUndo: () => void
}) {
  const inputId = useId()
  const shown = media.preview ?? media.url
  const isPdf = media.file ? media.file.type === 'application/pdf' : Boolean(media.url?.toLowerCase().endsWith('.pdf'))
  const hasSomething = Boolean(media.file || media.url)

  return (
    <div data-invalid={error ? '' : undefined}>
      <LabelText label={label} optional={optional} />
      <div
        className={clsx(
          'mt-1 flex items-center gap-4 rounded-lg border border-dashed p-3',
          error ? 'border-red-400' : 'border-zinc-300'
        )}
      >
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-zinc-100 text-xs text-zinc-500">
          {hasSomething && isPdf ? (
            <span className="font-semibold">PDF</span>
          ) : shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="" className="size-full object-cover" />
          ) : (
            'None'
          )}
        </div>
        <div className="min-w-0 flex-1 text-sm">
          {media.file ? (
            <p className="truncate font-medium">{media.file.name}</p>
          ) : media.url ? (
            <a href={media.url} target="_blank" rel="noreferrer" className="font-medium text-cyprus underline-offset-2 hover:underline">
              View current file
            </a>
          ) : (
            <p className="text-zinc-500">{hint}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
            <label htmlFor={inputId} className="cursor-pointer rounded-full border border-zinc-300 px-3 py-1 hover:bg-zinc-50">
              {hasSomething ? 'Replace' : 'Choose file'}
            </label>
            <input
              id={inputId}
              type="file"
              accept={accept}
              className="sr-only"
              onChange={(e) => {
                onPick(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            {media.file && media.url && (
              <button type="button" onClick={onUndo} className="rounded-full px-3 py-1 text-zinc-600 hover:bg-zinc-100">
                Keep current
              </button>
            )}
            {hasSomething && (
              <button type="button" onClick={onRemove} className="rounded-full px-3 py-1 text-red-700 hover:bg-red-50">
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
      <FieldError message={error} />
    </div>
  )
}
