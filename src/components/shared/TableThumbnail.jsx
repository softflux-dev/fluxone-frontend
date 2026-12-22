import { useState } from 'react'
import { ImageOff } from 'lucide-react'

export function TableThumbnail({ src, name }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400"
        title="No Image Available"
      >
        <ImageOff className="size-4" />
        <span className="mt-0.5 w-full whitespace-normal text-center text-[8px] leading-tight font-semibold">
          No Image<br />Available
        </span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={name || ''}
      onError={() => setFailed(true)}
      className="size-12 shrink-0 rounded-lg border border-slate-200 object-cover"
    />
  )
}
