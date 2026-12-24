import { EmployeeDisplay } from '@/components/shared/EmployeeDisplay'
import { formatDateLine } from '@/lib/formatDateTime'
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
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm" aria-label="Pending leave requests">
            <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th scope="col" className="w-[28%] px-3 py-3 font-semibold">Employee</th>
                <th scope="col" className="w-[20%] px-3 py-3 font-semibold">Branch</th>
                <th scope="col" className="w-[24%] px-3 py-3 font-semibold">Leave dates</th>
                <th scope="col" className="px-3 py-3 font-semibold">Reason</th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.id} className="[&>td]:px-3 [&>td]:py-4">
              <td>
              <EmployeeDisplay
                employee={item.employee || { fullName: item.managerName, imageUrl: item.managerImageUrl }}
                showBranchName={false}
              />
              </td>
              <td>
                {item.branchName || branchName ? (
                  <span className="inline-block rounded-full bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
                    {item.branchName || branchName}
                  </span>
                ) : null}
              </td>
              <td>
                <p className="font-medium">{formatDateLine(item.startDate)} – {formatDateLine(item.endDate)}</p>
                <p className="text-xs text-muted-foreground">{item.dayCount} {item.dayCount === 1 ? 'day' : 'days'}</p>
              </td>
              <td className="text-muted-foreground [overflow-wrap:anywhere]">{item.reason || '—'}</td>
              <td>
              <div className="flex justify-end gap-2">
                <Button size="sm" onClick={() => onDecide(item.id, { status: 'approved' })}>
                  Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => setRejecting(item)}>
                  Reject
                </Button>
              </div>
              </td>
            </tr>
          ))}
            </tbody>
          </table>
        </div>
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
