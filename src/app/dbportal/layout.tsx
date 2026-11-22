import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { template: '%s - Ceylon Lueur Admin', default: 'Ceylon Lueur Admin' },
  robots: { index: false, follow: false },
}

export default function DbPortalLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-zinc-50 text-zinc-900">{children}</div>
}
