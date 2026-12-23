import { DateRangeFields } from '@/components/shared/DateRangeFields'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { InventoryKpiCards } from '@/components/feature/dashboard/InventoryKpiCards'
import { StockAlertsTable } from '@/components/feature/dashboard/StockAlertsTable'
import { StockOutChart } from '@/components/feature/dashboard/StockOutChart'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { PageHeader } from '@/components/shared/PageHeader'
import { SlowLoadingBanner, useSlowLoadingHint } from '@/components/shared/SlowLoadingBanner'
import { OutOfStockList, RecentMovements, DemandStatus, VariantUpdates } from '@/components/feature/dashboard/InventoryPanels'
import { localIsoDate } from '@/lib/admin/dateRangePresets'
import { formatDateLine } from '@/lib/formatDateTime'
import { RefreshCw } from 'lucide-react'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { useInventoryDashboard } from '@/hooks/inventory/useInventoryDashboard'
import { toastError, toastInfo } from '@/lib/toast'

export function DashboardPage() {
  const today = localIsoDate()
  const [range, setRange] = useState({ from: today, to: today })
  const multipleDays = range.from !== range.to
  const periodLabel = (multipleDays ? [range.from, range.to] : [range.from])
    .map(date => formatDateLine(date + 'T00:00:00')).join(' – ')
  const { user } = useAuthSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const focusAlerts = searchParams.get('focus') === 'alerts'
  const requestId = searchParams.get('requestId') || ''

  const {
    kpis,
    panels = {},
    alerts,
    alertsPagination,
    stockGraphRows,
    setAlertsPage,
    setAlertsPageSize,
    loading,
    error,
    reload,
    updatedAt,
  } = useInventoryDashboard(range)

  const slowHint = useSlowLoadingHint(loading)
  const focusedRef = useRef(false)

  const lastErrorRef = useRef(null)
  useEffect(() => {
    if (error && error !== lastErrorRef.current) {
      lastErrorRef.current = error
      toastError(error)
    }
    if (!error) lastErrorRef.current = null
  }, [error])

  // Notification deep-link: /inventory?focus=alerts&requestId=
  useEffect(() => {
    if (!focusAlerts || focusedRef.current) return
    if (loading || !updatedAt) return
    focusedRef.current = true
    const el = document.getElementById('stock-alerts-panel')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    toastInfo('Branch stock request — add units via Control → Stock In, or Generate Order')
    // Drop focus flag; keep requestId so the row stays highlighted
    const next = new URLSearchParams(searchParams)
    next.delete('focus')
    setSearchParams(next, { replace: true })
  }, [focusAlerts, loading, updatedAt, searchParams, setSearchParams])

  return (
    <div className="space-y-5 pb-8 sm:space-y-6">
      <MotionHeader>
        <PageHeader
          eyebrow={user?.tenantName || 'Overview'}
          title="Inventory Dashboard"
          description={`${user?.branchName || 'Current branch'} · Current stock and requests · Movements for ${periodLabel}`}
          actions={
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:justify-end">
              <DateRangeFields
                compact
                from={range.from}
                to={range.to}
                max={today}
                onChange={({ from, to }) => {
                  if (from && to && from <= to && to <= today) setRange({ from, to })
                }}
              />
              <span className="text-xs text-slate-500">
                {updatedAt ? `Last updated ${updatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'Not loaded yet'}
              </span>
              <button
                type="button"
                onClick={reload}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh
              </button>
            </div>
          }
        />
      </MotionHeader>

      <SlowLoadingBanner show={slowHint} />

      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>
      ) : loading || !updatedAt ? (
        <div aria-busy="true" className="space-y-5">
          <InventoryKpiCards kpis={kpis} loading />
          <div className="h-72 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : (
        <>
          <MotionReveal delay={0.04}>
            <InventoryKpiCards kpis={kpis} />
          </MotionReveal>
          <div className="grid gap-5 xl:grid-cols-2">
            <div id="stock-alerts-panel" className="min-w-0 scroll-mt-24">
              <StockAlertsTable
                items={alerts}
                pagination={alertsPagination}
                onPageChange={setAlertsPage}
                onPageSizeChange={setAlertsPageSize}
                highlightId={requestId}
                className="h-full"
              />
            </div>
            <OutOfStockList items={panels.outItems} />
            <StockOutChart rows={stockGraphRows} periodLabel={periodLabel} />
            <RecentMovements items={panels.movements} showDate={multipleDays} periodLabel={periodLabel} />
            <DemandStatus items={panels.orders} counts={panels.orderCounts} />
            <VariantUpdates items={panels.variants} />
          </div>
        </>
      )}
    </div>
  )
}

export default DashboardPage
