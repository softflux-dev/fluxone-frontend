import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { InventoryKpiCards } from '@/components/feature/dashboard/InventoryKpiCards'
import { StockAlertsTable } from '@/components/feature/dashboard/StockAlertsTable'
import { StockOutChart } from '@/components/feature/dashboard/StockOutChart'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { PageHeader } from '@/components/shared/PageHeader'
import { SlowLoadingBanner, useSlowLoadingHint } from '@/components/shared/SlowLoadingBanner'
import { RefreshCw } from 'lucide-react'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { useInventoryDashboard } from '@/hooks/inventory/useInventoryDashboard'
import { toastError, toastInfo } from '@/lib/toast'

export function DashboardPage() {
  const { user } = useAuthSession()
  const [searchParams, setSearchParams] = useSearchParams()
  const focusAlerts = searchParams.get('focus') === 'alerts'
  const requestId = searchParams.get('requestId') || ''

  const {
    kpis,
    alerts,
    alertsPagination,
    stockGraphRows,
    setAlertsPage,
    setAlertsPageSize,
    loading,
    alertsLoading,
    error,
    reload,
    updatedAt,
  } = useInventoryDashboard()

  const slowHint = useSlowLoadingHint(loading || alertsLoading)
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
    if (alertsLoading) return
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
  }, [focusAlerts, alertsLoading, searchParams, setSearchParams])

  return (
    <div className="space-y-5 pb-8 sm:space-y-6">
      <MotionHeader>
        <PageHeader
          eyebrow={user?.tenantName || 'Overview'}
          title="Inventory Dashboard"
          description="Stock health, alerts and stock movement"
          actions={
            <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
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

      <div className="space-y-5 sm:space-y-6">
        <MotionReveal delay={0.04}>
          <div>
            <p className="mb-3 text-xs font-semibold tracking-[0.12em] text-slate-400 uppercase">
              Stock health
            </p>
            <InventoryKpiCards kpis={kpis} loading={loading} />
          </div>
        </MotionReveal>

        <div className="space-y-5">
          {/* Stacked full width: the alert table and the stock chart need the room */}
          <MotionReveal delay={0.08}>
            <StockAlertsTable
              items={alerts}
              loading={alertsLoading || loading}
              pagination={alertsPagination}
              onPageChange={setAlertsPage}
              onPageSizeChange={setAlertsPageSize}
              highlightId={requestId}
            />
          </MotionReveal>
          <MotionReveal delay={0.1}>
            <StockOutChart rows={stockGraphRows} loading={loading} />
          </MotionReveal>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage
