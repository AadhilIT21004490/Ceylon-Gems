import { formatPrice, getGemSpecs, type TProductItem } from '@/data'

// wa.me needs the full international number as digits only, without "+" or a leading "00".
const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '').replace(/^00/, '')

/** A link that opens a WhatsApp chat with the seller, with the stone's details already typed in. Null until a number is set. */
export function getWhatsappEnquiryUrl(product: TProductItem, pageUrl?: string) {
  if (!whatsappNumber) return null

  const message = [
    'Hello Ceylon Lueur, I would like to enquire about this stone:',
    '',
    `*${product.title}*`,
    ...(product.gem ? getGemSpecs(product.gem).map((spec) => `${spec.label}: ${spec.value}`) : []),
    `Price: ${formatPrice(product.price)}`,
    ...(product.availability ? [`Availability: ${product.availability}`] : []),
    ...(pageUrl ? ['', pageUrl] : []),
  ].join('\n')

  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
}
