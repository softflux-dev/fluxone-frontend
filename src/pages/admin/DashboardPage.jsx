import { Link } from 'react-router-dom'
import { PATHS } from '@/router/paths'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { formatDateLine } from '@/lib/formatDateTime'
import { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { PageHeader } from '@/components/shared/PageHeader'
import { DateRangeFields } from '@/components/shared/DateRangeFields'
import { SlowLoadingBanner, useSlowLoadingHint } from '@/components/shared/SlowLoadingBanner'
import { AdminWelcomeBanner } from '@/components/feature/admin/dashboard/AdminWelcomeBanner'
import { AdminKpiCards } from '@/components/feature/admin/dashboard/AdminKpiCards'
import { AdminBranchSalesCard } from '@/components/feature/admin/dashboard/AdminBranchSalesCard'
import { useAdminDashboard } from '@/hooks/admin/useAdminDashboard'
import { useAdminBranchDetail } from '@/hooks/admin/useAdminBranchDetail'
import { useAdminLeaves } from '@/hooks/admin/useAdminLeaves'
import { useAdminCompanyDetail } from '@/hooks/admin/useAdminCompanyDetail'
import { AdminCompanyDailyChart } from '@/components/feature/admin/dashboard/AdminCompanyDailyChart'
import { AdminCompanyTopProducts } from '@/components/feature/admin/dashboard/AdminCompanyTopProducts'
import { AdminBranchTopEmployees } from '@/components/feature/admin/dashboard/one-branch/AdminBranchTopEmployees'
import { AdminNeedsAttentionCard } from '@/components/feature/admin/dashboard/one-branch/AdminNeedsAttentionCard'
import { DATE_PRESETS, DEFAULT_PRESET, localIsoDate, presetRange } from '@/lib/admin/dateRangePresets'
import { AdminOneBranchView } from '@/components/feature/admin/dashboard/one-branch/AdminOneBranchView'
import { toastError, toastSuccess } from '@/lib/toast'
import { buildBranchColorMap, buildBranchRows, companyTotals } from '@/lib/admin/adminBranchRows'
import { DashboardBranchSelect } from '@/components/feature/admin/dashboard/DashboardBranchSelect'
import { BRAND } from '@/lib/constants'
import { NativeSelect } from '@/components/ui/select'
import { useAuthSession } from '@/hooks/shared/useAuthSession'

export function DashboardPage() {
  const { user } = useAuthSession()
  const today = localIsoDate()
  // Page-header filters drive the whole dashboard. Default: this month to date.
  const [preset, setPreset] = useState(DEFAULT_PRESET)
  const [from, setFrom] = useState(() => presetRange(DEFAULT_PRESET).from)
  const [to, setTo] = useState(() => presetRange(DEFAULT_PRESET).to)

  const applyPreset = (key) => {
    setPreset(key)
    const range = presetRange(key)
    if (range) {
      setFrom(range.from)
      setTo(range.to)
    }
  }
  const [selectedBranch, setSelectedBranch] = useState('all')

  const {
    loading,
    error,
    branches,
    kpis,
    branchProfitOverview,
    branchInventoryStatus,
    reload: reloadDashboard,
    updatedAt,
  } = useAdminDashboard({ from, to, branchId: selectedBranch })

  const detail = useAdminBranchDetail({ branchId: selectedBranch, from, to })
  const { decideLeave } = useAdminLeaves()
  const isOneBranch = selectedBranch !== 'all'
  const company = useAdminCompanyDetail({ enabled: !isOneBranch, from, to })
  const saleCounts = useMemo(
    () => new Map((company.data?.daily?.branches || []).map((b) => [b.id, b.saleCount])),
    [company.data],
  )
  const refreshing = loading || detail.loading || company.loading
  const refreshAll = () => {
    reloadDashboard()
    detail.reload()
    company.reload()
  }
  const periodLabel = [from, to].filter(Boolean).map(day => formatDateLine(day + 'T00:00:00')).join(' – ')
  const branchOptions = branches.map((b) => ({ value: b.id, label: b.name }))
  // Plain select for a short list; searchable once there are 10 or more branches.
  const manyBranches = branches.filter((b) => b.id !== 'all').length >= 10

  const handleDecideLeave = async (leaveId, body) => {
    const res = await decideLeave(leaveId, body)
    if (res.success) {
      toastSuccess(body.status === 'approved' ? 'Leave approved' : 'Leave rejected')
      detail.reload()
      company.reload()
    } else {
      toastError(res.error || 'Could not save the decision')
    }
    return res.success
  }

  const slowHint = useSlowLoadingHint(loading)
  const branchColors = useMemo(() => buildBranchColorMap(branches.filter((b) => b.id !== 'all')), [branches])
  const branchRows = useMemo(
    () => buildBranchRows(branchProfitOverview, branchInventoryStatus),
    [branchProfitOverview, branchInventoryStatus],
  )

  return (
    <div className="space-y-5 pb-8 sm:space-y-6">
      <MotionHeader>
        <PageHeader
          className="sm:flex-wrap"
          eyebrow={user?.tenantName || 'Overview'}
          title="Admin Dashboard"
          description={
            <span className="inline-flex flex-wrap rounded-md bg-primary/5 px-2 py-1 text-xs font-medium text-primary">
              Showing {branches.find(b => b.id === selectedBranch)?.name || 'All branches'} · {periodLabel}
            </span>
          }
          actions={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              {manyBranches ? (
                <div className="flex w-full items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-sm shadow-sm sm:w-72">
                  <span className="shrink-0 text-slate-500">Branch</span>
                  <DashboardBranchSelect
                    label="Branch"
                    searchPlaceholder="Search branches…"
                    options={branchOptions}
                    value={selectedBranch}
                    onChange={setSelectedBranch}
                    className="min-w-0 flex-1"
                  />
                </div>
              ) : (
                <label className="flex w-full items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-sm shadow-sm sm:w-auto">
                  <span className="shrink-0 text-slate-500">Branch</span>
                  <NativeSelect
                    value={selectedBranch}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                    className="h-7 border-0 bg-transparent py-0 text-xs font-semibold text-slate-800 shadow-none focus:ring-0"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              )}

              <label className="flex w-full items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-sm shadow-sm sm:w-auto">
                <span className="shrink-0 text-slate-500">Period</span>
                <NativeSelect
                  value={preset}
                  onChange={(e) => applyPreset(e.target.value)}
                  className="h-7 border-0 bg-transparent py-0 text-xs font-semibold text-slate-800 shadow-none focus:ring-0"
                >
                  {DATE_PRESETS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </NativeSelect>
              </label>

              <DateRangeFields
                compact
                from={from}
                to={to}
                max={today}
                onChange={({ from: nextFrom, to: nextTo }) => {
                  setFrom(nextFrom || today)
                  setTo(nextTo || today)
                  setPreset('custom')
                }}
              />

              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <span className="text-xs text-slate-500">
                  {updatedAt ? `Last updated ${updatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Not loaded yet'}
                </span>
                <button
                  type="button"
                  onClick={refreshAll}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Refresh
                </button>
              </div>
            </div>
          }
        />
      </MotionHeader>

      <AdminWelcomeBanner />
      <SlowLoadingBanner show={slowHint} />

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="space-y-5 sm:space-y-6">
        {loading && !kpis ? (
          <div className={isOneBranch ? "grid gap-4 sm:grid-cols-3" : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"}>
            {(isOneBranch ? [0, 1, 2] : [0, 1, 2, 3, 4]).map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : (
          <AdminKpiCards
            kpis={kpis || {}}
            marginSummary={branchProfitOverview?.summary}
            earningsOnly={isOneBranch}
          />
        )}

        {isOneBranch ? (
          <AdminOneBranchView
            detail={detail.data}
            loading={detail.loading}
            error={detail.error}
            summary={branchProfitOverview?.summary}
            transactions={kpis?.totalSale?.transactions}
            periodLabel={periodLabel}
            onDecideLeave={handleDecideLeave}
          />
        ) : (
          <>
            <MotionReveal delay={0.05}>
              <SurfaceCard padding="none" bodyClassName="divide-y divide-border">
                {loading && !branchProfitOverview ? (
                  <div className="h-64 animate-pulse rounded-2xl bg-slate-50" />
                ) : (
                  <AdminBranchSalesCard rows={branchRows} colorMap={branchColors} saleCounts={saleCounts} />
                )}
                {company.error && (
                  <p className="px-5 py-3 text-sm text-red-800">{company.error}</p>
                )}
                {company.data ? (
                  <div>
                    <AdminCompanyDailyChart
                      daily={company.data.daily}
                      colorMap={branchColors}
                      totals={{
                        ...companyTotals(branchRows),
                        sales: [...saleCounts.values()].reduce((sum, n) => sum + (n || 0), 0),
                      }}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-5 text-xs">
                      <span className="text-muted-foreground">Select a branch in the legend to hide or show its revenue.</span>
                      <Link className="font-semibold text-primary hover:underline" to={PATHS.admin.sales}>Open Sales Report →</Link>
                    </div>
                  </div>
                ) : !company.error ? (
                  <div className="h-64 animate-pulse bg-slate-50" />
                ) : null}
              </SurfaceCard>
            </MotionReveal>
            {company.data && (
              <>
                <div className="grid gap-5 lg:grid-cols-2">
                  <AdminCompanyTopProducts
                    top={company.data.products.top}
                    lowest={company.data.products.lowest}
                    totals={company.data.products.totals}
                    topTotals={company.data.products.topTotals}
                    colorMap={branchColors}
                  />
                  <AdminBranchTopEmployees
                    employees={company.data.employees}
                    description={`Performance score out of 100 · All branches · ${periodLabel}`}
                    showBranch
                  />
                </div>

                <AdminNeedsAttentionCard pending={company.data.pendingLeaves} onDecide={handleDecideLeave} />
              </>
            )}
          </>
        )}
      </div>

      <p className="text-center text-[11px] text-slate-400">
        Accent · <span style={{ color: BRAND.purple }}>FluxOne</span> enterprise analytics
      </p>
    </div>
  )
}

export default DashboardPage
