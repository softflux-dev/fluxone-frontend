import { useState } from 'react'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Button } from '@/components/ui/button'
import { LeaveDetailDialog } from '@/components/feature/admin/leaves/LeaveDetailDialog'

export function AdminNeedsAttentionCard({ branchName = null, pending, onDecide }) {
  const [rejecting, setRejecting] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const items = pending?.items || []
  const total = pending?.total ?? items.length
  const others = Math.max(0, (pending?.companyPendingCount || 0) - total)

  return (
    <SurfaceCard
      title="Needs attention"
      description={branchName ? `Leave requests waiting from ${branchName}` : 'Leave requests waiting across all branches'}
    >
      {!items.length ? (
        <p className="py-6 text-center text-sm text-slate-500">{branchName ? 'No leave requests waiting from this branch.' : 'No leave requests waiting.'}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-medium text-slate-800">{item.managerName}</p>
                {!branchName && item.branchName ? <p className="text-xs text-slate-500">{item.branchName}</p> : null}
                <p className="text-xs text-slate-500">
                  {item.startDate} – {item.endDate} · {item.dayCount} day(s)
                </p>
                {item.reason ? <p className="text-xs text-slate-500">{item.reason}</p> : null}
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => onDecide(item.id, { status: 'approved' })}>
                  Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => setRejecting(item)}>
                  Reject
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {items.length || others ? (
        <p className="mt-3 text-xs text-slate-500">
          {branchName
            ? `Showing ${items.length} leave request(s) from ${branchName} · ${others} waiting across all branches`
            : `Showing ${items.length} of ${total} leave requests · up to 5 show here`}
        </p>
      ) : null}

      <LeaveDetailDialog
        open={!!rejecting}
        onOpenChange={(open) => !open && !submitting && setRejecting(null)}
        row={rejecting}
        presetDecision="rejected"
        lockDecision
        submitting={submitting}
        onConfirm={async (decision) => {
          setSubmitting(true)
          try {
            if (await onDecide(rejecting.id, decision)) setRejecting(null)
          } finally {
            setSubmitting(false)
          }
        }}
      />
    </SurfaceCard>
  )
}

export default AdminNeedsAttentionCard
