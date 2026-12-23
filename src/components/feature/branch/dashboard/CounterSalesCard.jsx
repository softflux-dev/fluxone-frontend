import { Monitor } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { BRAND } from '@/lib/constants'
import { cn } from '@/lib/utils'

const COUNTER_COLORS = [BRAND.purple, BRAND.deep, '#2563eb', '#16a34a']

// Hide internal UUIDs — only show configured POS name/code
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuidLike(value) {
  return UUID_RE.test(String(value || '').trim())
}

function displayCounterLabel(counter = {}) {
  const code = String(counter.code || '').trim()
  const name = String(counter.name || '').trim()
  if (code && !isUuidLike(code)) return code
  if (name && !isUuidLike(name)) return name
  return 'Unassigned till'
}

export function CounterSalesCard({ counters = [], className }) {
  const { format } = useCurrency()
  const list = Array.isArray(counters) ? counters : []
  const total = list.reduce((sum, c) => sum + (Number(c.sales) || 0), 0)

  return (
    <SurfaceCard
      className={cn('w-full', className)}
      title="POS Counter Sales"
      description="Sales per configured POS counter name/code"
      actions={
        list.length > 0 ? (
          <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-900 border border-purple-100">
            {format(total)} combined turnover
          </span>
        ) : null
      }
    >
      {list.length === 0 ? (
        <EmptyState
          icon={Monitor}
          title="No POS counter sales"
          description="Counter breakdown appears once sales are recorded against POS terminals."
          className="py-10"
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] gap-3.5">
          {list.map((counter, index) => {
            const salesNum = Number(counter.sales) || 0
            const share = total > 0 ? ((salesNum / total) * 100).toFixed(1) : '0.0'
            const barColor = COUNTER_COLORS[index % COUNTER_COLORS.length]
            const label = displayCounterLabel(counter)

            return (
              <div
                key={counter.id || label}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition-all hover:bg-slate-50 hover:border-purple-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex size-9 shrink-0 items-center justify-center rounded-lg"
                      style={{ background: BRAND.soft, color: BRAND.deep }}
                    >
                      <Monitor className="size-4.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900" title={label}>
                        {label}
                      </p>
                      <p className="text-xs text-slate-500">{counter.orders} orders processed</p>
                    </div>
                  </div>

                  <div className="ml-auto min-w-0 break-words text-right">
                    <p className="text-base font-extrabold text-slate-900">{format(salesNum)}</p>
                    <p className="text-xs font-semibold text-purple-700">{share}% share</p>
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${share}%`,
                      background: barColor,
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </SurfaceCard>
  )
}
