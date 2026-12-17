import { Button } from '@/components/ui/button'
import { AdminBranchDailyChart } from './AdminBranchDailyChart'
import { AdminBranchHeatmap } from './AdminBranchHeatmap'
import { AdminBranchCashierCard } from './AdminBranchCashierCard'
import { AdminBranchTopEmployees } from './AdminBranchTopEmployees'
import { AdminBranchTopProducts } from './AdminBranchTopProducts'
import { AdminNeedsAttentionCard } from './AdminNeedsAttentionCard'
import { SlowLoadingBanner } from '@/components/shared/SlowLoadingBanner'

// Everything shown when one branch is selected (dev notes, one-branch screen).
// Stock widgets and Recent Activity are not part of this view.
export function AdminOneBranchView({ detail, loading, error, from, to, onShowAll, onDecideLeave }) {
  const branchName = detail?.branch?.name || 'Selected branch'

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-sm">
        <span className="text-slate-700">
          Showing: <strong>{branchName}</strong> · {from} – {to}
        </span>
        <Button variant="outline" size="sm" onClick={onShowAll}>
          Show all branches
        </Button>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      ) : null}
      <SlowLoadingBanner show={loading && !detail} />

      {!detail ? (
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : (
        <>
          <AdminBranchDailyChart days={detail.daily} branchName={branchName} />

          <div className="grid gap-5 lg:grid-cols-2">
            <AdminBranchHeatmap cells={detail.heatmap} />
            <AdminBranchTopProducts top={detail.products.top} lowest={detail.products.lowest} />
          </div>

          <AdminBranchCashierCard cashiers={detail.cashiers} />

          <AdminBranchTopEmployees employees={detail.employees} />

          <AdminNeedsAttentionCard
            branchName={branchName}
            pending={detail.pendingLeaves}
            onDecide={onDecideLeave}
          />
        </>
      )}
    </div>
  )
}

export default AdminOneBranchView
