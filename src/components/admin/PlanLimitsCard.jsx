import { AlertTriangle } from 'lucide-react'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Button } from '@/components/ui/button'
import { usePlanLimits } from '@/hooks/admin/usePlanLimits'
import { toastFromResult } from '@/lib/toast'

// Sections: which items each limit counts, and the usage key that holds its limit.
const SECTIONS = [
  { type: 'branch', label: 'Branches', listKey: 'branches', usageKey: 'maxBranches' },
  { type: 'user', label: 'Employees', listKey: 'users', usageKey: 'maxTotalEmployees' },
  { type: 'product', label: 'Products', listKey: 'products', usageKey: 'maxProducts' },
  { type: 'bundle', label: 'Bundles', listKey: 'bundles', usageKey: 'maxBundles' },
]

const ROLE_LABEL = { branch_manager: 'Branch manager', inventory_manager: 'Inventory manager', cashier: 'Cashier' }

function isActive(item, type) {
  if (type === 'branch') return item.status === 'open'
  if (type === 'user') return item.active
  return item.status === 'active'
}

function stateText(item, type) {
  if (item.blockedBy) return item.blockedBy === 'system' ? 'Blocked: over the limit for 48 hours' : 'Blocked by you'
  if (isActive(item, type)) return 'Active'
  return type === 'branch' ? 'Closed' : 'Inactive'
}

function Row({ item, type, onToggle, disabled }) {
  const active = isActive(item, type)
  const name = item.name
  const detail = type === 'user' ? ROLE_LABEL[item.role] || item.role : null
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-slate-900">{name}</p>
        <p className="text-xs text-slate-500">
          {detail ? `${detail} · ` : ''}
          {stateText(item, type)}
        </p>
      </div>
      {item.blockedBy ? (
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => onToggle(type, item.id, false)}>
          Unblock
        </Button>
      ) : active ? (
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => onToggle(type, item.id, true)}>
          Block
        </Button>
      ) : null}
    </li>
  )
}

// Plan limits card on the Invoices page (D29, D30). Shows what is over, and lets the admin choose what stays active.
export function PlanLimitsCard() {
  const { data, loading, mutating, setBlocked } = usePlanLimits()
  if (loading || !data?.plan) return null

  const over = data.over || []
  const overLabels = over.map((o) => o.label.replace(/^Maximum /i, '').toLowerCase()).join(', ')

  const onToggle = async (type, id, blocked) => {
    const result = await setBlocked(type, id, blocked)
    toastFromResult(result, blocked ? 'Blocked.' : 'Unblocked.')
  }

  return (
    <SurfaceCard
      title="Plan limits"
      description="Choose which items stay active. Unblocking needs room in your plan."
    >
      {over.length > 0 && (
        <div role="alert" className="mb-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            You are over your plan limit for {overLabels}.{' '}
            {data.blocked
              ? 'The 48 hours have passed, so the extra items are blocked automatically. The oldest stay active.'
              : `About ${data.hoursLeft} hours are left to choose. After that, the extra items are blocked automatically and the oldest stay active.`}
          </p>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {SECTIONS.map((section) => {
          const limit = data.plan.limits?.[section.usageKey]
          const used = data.usage?.[section.usageKey] ?? 0
          const items = data.items?.[section.listKey] || []
          const cap = limit?.unlimited ? 'unlimited' : limit ? limit.value : 'not in your plan'
          return (
            <section key={section.type} aria-label={section.label}>
              <h3 className="flex items-baseline justify-between text-sm font-semibold text-slate-900">
                {section.label}
                <span className="text-xs font-normal text-slate-500 tnum">
                  {used} of {cap}
                </span>
              </h3>
              <ul className="mt-2 max-h-80 divide-y divide-slate-200 overflow-y-auto">
                {items.length === 0 && <li className="py-3 text-sm text-slate-500">None yet.</li>}
                {items.map((item) => (
                  <Row key={item.id} item={item} type={section.type} onToggle={onToggle} disabled={mutating} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </SurfaceCard>
  )
}
