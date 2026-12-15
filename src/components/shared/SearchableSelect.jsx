import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

// Button that opens a searchable list. Used when there are too many options for a native select.
export function SearchableSelect({ options, value, onChange, label, searchPlaceholder = 'Search…', className }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const listId = useId()
  const selected = options.find((o) => o.value === value)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  }, [options, query])

  // Close on a click outside the control.
  useEffect(() => {
    if (!open) return
    const onDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const choose = (next) => {
    onChange(next)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false)
        }}
        className="flex h-7 w-full items-center justify-between gap-2 rounded-md text-left text-xs font-semibold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E238F]/40"
      >
        <span className="truncate">{selected?.label ?? 'Select'}</span>
        <ChevronDown className="size-3.5 shrink-0 text-slate-500" aria-hidden="true" />
      </button>

      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
            <Search className="size-3.5 text-slate-400" aria-hidden="true" />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(false)
                if (e.key === 'Enter' && shown[0]) choose(shown[0].value)
              }}
              placeholder={searchPlaceholder}
              aria-label={`${label} search`}
              className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <ul id={listId} role="listbox" aria-label={label} className="max-h-64 overflow-y-auto py-1">
            {shown.map((o) => (
              <li key={o.value} role="option" aria-selected={o.value === value}>
                <button
                  type="button"
                  onClick={() => choose(o.value)}
                  className={cn(
                    'block w-full px-3 py-2 text-left text-sm hover:bg-[#F6DBF4]/60',
                    o.value === value ? 'font-semibold text-[#650666]' : 'text-slate-700',
                  )}
                >
                  {o.label}
                </button>
              </li>
            ))}
            {!shown.length ? <li className="px-3 py-2 text-sm text-slate-500">No match</li> : null}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
