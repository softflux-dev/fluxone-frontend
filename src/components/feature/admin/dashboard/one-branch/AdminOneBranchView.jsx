import { Link } from 'react-router-dom'
import { Wallet, TrendingUp, Percent, Receipt } from 'lucide-react'
import { PATHS } from '@/router/paths'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { AdminBranchDailyChart } from './AdminBranchDailyChart'
import { AdminBranchHeatmap } from './AdminBranchHeatmap'
import { AdminBranchCashierCard } from './AdminBranchCashierCard'
import { AdminBranchTopEmployees } from './AdminBranchTopEmployees'
import { AdminBranchTopProducts } from './AdminBranchTopProducts'
import { AdminNeedsAttentionCard } from './AdminNeedsAttentionCard'
import { SlowLoadingBanner } from '@/components/shared/SlowLoadingBanner'

// Everything shown when one branch is selected (dev notes, one-branch screen).
// Stock widgets and Recent Activity are not part of this view.
export function AdminOneBranchView({ detail, loading, error, summary, transactions, periodLabel, onDecideLeave }) {
  const { format } = useCurrency()
  const metrics = [
    ['Revenue', summary?.totalRevenue == null ? '—' : format(summary.totalRevenue), Wallet],
    ['Profit', summary?.totalProfit == null ? '—' : format(summary.totalProfit), TrendingUp],
    ['Margin', summary?.avgMarginPct == null ? '—' : `${summary.avgMarginPct}%`, Percent],
    ['Transactions', transactions?.toLocaleString('en-US') ?? '—', Receipt],
  ]
  const branchName = detail?.branch?.name || 'Selected branch'

  return (
    <div className="space-y-5 sm:space-y-6">
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      ) : null}
      <SlowLoadingBanner show={loading && !detail} />

      {!detail ? (
        <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : (
        <>
          <SurfaceCard title={`${branchName} — at a glance`} bodyClassName="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
            <dl className="grid min-w-0 auto-rows-fr grid-cols-2 gap-3">
              {metrics.map(([label, value, Icon]) => (
                <div key={label} className="rounded-xl border border-border bg-gradient-to-br from-primary/[0.04] to-transparent p-3 sm:p-5">
                  <dt className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted-foreground">
                    <span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="size-4" aria-hidden="true" /></span>
                    {label}
                  </dt>
                  <dd className="mt-3 break-words text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{value}</dd>
                  {label === 'Margin' && detail.companyMarginPct != null && (
                    <dd className="text-xs text-muted-foreground">Company {detail.companyMarginPct}%</dd>
                  )}
                </div>
              ))}
            </dl>
            <AdminBranchHeatmap cells={detail.heatmap} branchName={branchName} periodLabel={periodLabel} />
          </SurfaceCard>

          <SurfaceCard padding="none" bodyClassName="divide-y divide-border">
            <AdminBranchCashierCard cashiers={detail.cashiers} />
            <div>
              <AdminBranchDailyChart days={detail.daily} branchName={branchName} />
              <div className="px-5 pb-5 text-right">
                <Link className="text-xs font-semibold text-primary hover:underline" to={PATHS.admin.sales}>
                  Open Sales Report →
                </Link>
              </div>
            </div>
          </SurfaceCard>

          <div className="grid gap-5 xl:grid-cols-2">
            <AdminBranchTopProducts top={detail.products.top} lowest={detail.products.lowest} />
            <AdminBranchTopEmployees
              employees={detail.employees}
              description={`Performance score out of 100 · ${branchName} · ${periodLabel}`}
            />
          </div>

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
