import { FileDown, Calendar, RefreshCw } from 'lucide-react'
import { useRef, useState } from 'react'
import { BranchKpiCards } from '@/components/feature/branch/dashboard/BranchKpiCards'
import { BranchWelcomeBanner } from '@/components/feature/branch/dashboard/BranchWelcomeBanner'
import { DailySalesSummary } from '@/components/feature/branch/dashboard/DailySalesSummary'
import { CounterSalesCard } from '@/components/feature/branch/dashboard/CounterSalesCard'
import { ProductSalesInsights } from '@/components/feature/branch/dashboard/ProductSalesInsights'
import { SalesChart } from '@/components/feature/branch/dashboard/SalesChart'
import { StaffPerformanceTable } from '@/components/feature/branch/dashboard/StaffPerformanceTable'
import { BranchStockSnapshot } from '@/components/feature/branch/dashboard/BranchStockSnapshot'
import { PendingRequests, PeriodComparison } from '@/components/feature/branch/dashboard/BranchActions'
// Phase 2 — restore when AI Business Insights ships
// import { AiBusinessInsights } from '@/components/feature/branch/dashboard/AiBusinessInsights'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { useBranchDashboard } from '@/hooks/branch/useBranchDashboard'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { BRAND } from '@/lib/constants'
import { formatPct } from '@/lib/branch/mapBranchDashboard'
import { downloadBranchDashboardPdf } from '@/lib/export/pdfDownload'
import { shopTodayIso } from '@/lib/shopDate'
import { toastError, toastSuccess } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useCurrency } from '@/hooks/shared/useCurrency'

export function DashboardPage() {
  const { data, date, from, to, setRange, loading, reload, updatedAt } = useBranchDashboard()
  const { user } = useAuthSession()
  const { format: formatCurrency } = useCurrency()
  const pdfBusyRef = useRef(false)
  const [pdfBusy, setPdfBusy] = useState(false)

  // Max selectable day = today (no future dates)
  const today = shopTodayIso()

  async function handleDownloadPDF() {
    if (pdfBusyRef.current) return
    pdfBusyRef.current = true
    setPdfBusy(true)

    try {
      const result = downloadBranchDashboardPdf({
        companyName: user?.tenantName || user?.companyName || 'Company',
        branchName: data.branchName || user?.branchName || 'Branch',
        managerName: user?.name || 'Branch Manager',
        date,
        from,
        to,
        kpis: data.kpis || {},
        dailySummary: data.dailySummary || {},
        topProducts: data.topProducts || [],
        lowProducts: data.lowProducts || [],
        staff: data.staff || [],
        counters: data.counters || [],
        formatCurrency,
        formatPct,
      })
      toastSuccess(`Downloaded ${result.filename}`, {
        toastId: 'branch-dashboard-pdf-report',
      })
    } catch (err) {
      toastError(err?.message || 'PDF download failed', {
        toastId: 'branch-dashboard-pdf-error',
      })
    } finally {
      pdfBusyRef.current = false
      setPdfBusy(false)
    }
  }

  return (
    <div className="space-y-5 pb-8 sm:space-y-6">
      <MotionHeader>
        <PageHeader
          eyebrow={user?.tenantName || 'Overview'}
          title={data.branchName ? `${data.branchName} Dashboard` : 'Branch Dashboard'}
          description="Sales, profit, staff & inventory overview"
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              {/* From / To — same day allowed; future dates blocked */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-xs sm:text-sm shadow-2xs">
                <Calendar className="size-4 text-purple-700 shrink-0" />
                <label className="inline-flex items-center gap-1.5">
                  <span className="shrink-0 text-slate-500 font-medium">From</span>
                  <input
                    type="date"
                    value={from}
                    max={to || today}
                    onChange={(event) => setRange({ from: event.target.value })}
                    className="min-w-0 border-0 bg-transparent font-semibold text-slate-900 outline-none"
                  />
                </label>
                <span className="text-slate-300">–</span>
                <label className="inline-flex items-center gap-1.5">
                  <span className="shrink-0 text-slate-500 font-medium">To</span>
                  <input
                    type="date"
                    value={to}
                    min={from || undefined}
                    max={today}
                    onChange={(event) => setRange({ to: event.target.value })}
                    className="min-w-0 border-0 bg-transparent font-semibold text-slate-900 outline-none"
                  />
                </label>
              </div>

              <Button
                type="button"
                onClick={handleDownloadPDF}
                loading={pdfBusy}
                className="text-white font-semibold cursor-pointer shadow-xs gap-1.5 disabled:cursor-not-allowed disabled:opacity-70"
                style={{ background: `linear-gradient(90deg, ${BRAND.purple}, ${BRAND.deep})` }}
              >
                <FileDown className="size-4" />
                Download Report (PDF)
              </Button>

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

      <BranchWelcomeBanner />

      <div
        className={cn(
          'space-y-5 transition-opacity duration-300 sm:space-y-6',
          loading && 'opacity-60',
        )}
      >
        <BranchKpiCards kpis={data.kpis} />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <MotionReveal delay={0.03} className="h-full min-w-0">
            <SalesChart series={data.salesByHour} className="h-full" />
          </MotionReveal>
          <MotionReveal delay={0.06} className="h-full min-w-0">
            <DailySalesSummary summary={data.dailySummary} className="h-full" />
          </MotionReveal>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
          <MotionReveal delay={0.09} className="h-full min-w-0">
            <ProductSalesInsights topProducts={data.topProducts} lowProducts={data.lowProducts} className="h-full" />
          </MotionReveal>
          <MotionReveal delay={0.11} className="h-full min-w-0">
            <CounterSalesCard counters={data.counters} className="h-full" />
          </MotionReveal>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
          <MotionReveal delay={0.13} className="h-full min-w-0">
            <StaffPerformanceTable staff={data.staff} className="h-full" />
          </MotionReveal>
          <MotionReveal delay={0.15} className="h-full min-w-0">
            <BranchStockSnapshot snapshot={data.stockSnapshot} loading={loading} />
          </MotionReveal>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:gap-6">
          <MotionReveal delay={0.17} className="h-full min-w-0">
            <PendingRequests requests={data.pendingRequests} health={data.stockHealth} loading={loading} reload={reload} />
          </MotionReveal>
          <MotionReveal delay={0.19} className="h-full min-w-0">
            <PeriodComparison current={data.kpis} previous={data.previousPeriod} range={data.range} loading={loading} />
          </MotionReveal>
        </div>

        {/* Phase 2 — restore when AI Business Insights ships
        <MotionReveal delay={0.18}>
          <AiBusinessInsights data={data} />
        </MotionReveal>
        */}
      </div>

      <p className="text-center text-[11px] text-slate-400">
        Accent · <span style={{ color: BRAND.purple }}>FluxOne</span> branch analytics
      </p>
    </div>
  )
}

export default DashboardPage
