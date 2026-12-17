import { cn } from '@/lib/utils'

// Exclusive choice (e.g. Top 5 / Lowest 5). One option is selected at a time.
export function SegmentedControl({ options, value, onChange, label, className }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5', className)}
    >
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-md px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E238F]/40',
              selected ? 'bg-[#8E238F] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-slate-900',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

// Independent on/off chip (e.g. show or hide a line). Shows a coloured dot when on.
export function ToggleChip({ active, onToggle, color, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8E238F]/40',
        active ? 'border-slate-300 bg-white text-slate-800 shadow-sm' : 'border-dashed border-slate-300 bg-transparent text-slate-400',
      )}
    >
      <span className="size-2 rounded-full" style={{ background: active ? color : '#CBD5E1' }} />
      {children}
    </button>
  )
}
