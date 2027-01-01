import { useState } from 'react'
import { BRAND } from '@/lib/constants'
import { Truck } from 'lucide-react'

export function SupplierAvatar({ row }) {
  const [failed, setFailed] = useState(false)

  if (row.imageUrl && !failed) {
    return (
      <img
        src={row.imageUrl}
        alt={row.companyName || ''}
        onError={() => setFailed(true)}
        className="size-10 shrink-0 rounded-xl bg-white object-cover shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"
      />
    )
  }

  return (
    <div
      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
      style={{ background: `linear-gradient(145deg, ${BRAND.purple}, ${BRAND.deep})` }}
      role="img"
      aria-label={row.companyName || 'No supplier image'}
    >
      <Truck className="size-5" />
    </div>
  )
}
