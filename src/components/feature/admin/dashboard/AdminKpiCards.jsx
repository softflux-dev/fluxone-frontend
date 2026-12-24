import {
  CircleDollarSign,
  CalendarCheck,
  TrendingUp,
  Receipt,
  Percent,
} from 'lucide-react'
import { StatCard } from '@/components/shared/StatsCards'
import { cn } from '@/lib/utils'

function noteFor(key, companyMarginPct) {
  if (key === 'profitMargin' && companyMarginPct != null) return `Company ${companyMarginPct}%`
  if (key === 'totalSale') return 'Transactions'
  if (key === 'profitMargin') return 'Profit ÷ Revenue'
  if (key === 'lastMonthEarning') return LAST_MONTH_NOTE
  if (key === 'thisYearEarning') return THIS_YEAR_NOTE
  return undefined
}

// Five cards, in the order of the developer notes.
// `value` returns the text shown on the card; `kpis` is the dashboard API payload.
const KPI_CONFIG = [
  {
    key: 'todayEarning',
    title: 'Today Earning',
    subtitle: 'Sales earning for the selected range',
    icon: CircleDollarSign,
    gradient: 'from-purple-500/10 via-purple-500/5 to-transparent',
    iconGradient: 'from-purple-600 to-indigo-700',
    value: (kpis) => kpis.todayEarning?.formatted,
  },
  {
    key: 'lastMonthEarning',
    title: 'Last Month Earning',
    subtitle: 'Closed calendar month earnings',
    icon: CalendarCheck,
    gradient: 'from-blue-500/10 via-blue-500/5 to-transparent',
    iconGradient: 'from-blue-600 to-cyan-600',
    value: (kpis) => kpis.lastMonthEarning?.formatted,
  },
  {
    key: 'thisYearEarning',
    title: 'This Year Earning',
    subtitle: 'Earnings year to date',
    icon: TrendingUp,
    gradient: 'from-emerald-500/10 via-emerald-500/5 to-transparent',
    iconGradient: 'from-emerald-600 to-teal-700',
    value: (kpis) => kpis.thisYearEarning?.formatted,
  },
  {
    key: 'totalSale',
    title: 'Total Sale',
    subtitle: 'Transactions in the selected range',
    icon: Receipt,
    gradient: 'from-amber-500/10 via-amber-500/5 to-transparent',
    iconGradient: 'from-amber-500 to-orange-600',
    value: (kpis) =>
      kpis.totalSale?.transactions == null
        ? null
        : kpis.totalSale.transactions.toLocaleString('en-US'),
  },
  {
    key: 'profitMargin',
    title: 'Profit Margin',
    subtitle: 'Profit ÷ revenue for the selected range',
    icon: Percent,
    gradient: 'from-rose-500/10 via-rose-500/5 to-transparent',
    iconGradient: 'from-rose-500 to-pink-600',
    value: (kpis, summary) => (summary?.avgMarginPct == null ? null : `${summary.avgMarginPct}%`),
  },
]

// Sub-lines for the month and year cards (dev notes): the closed month's name, and Jan to this month.
const today = new Date()
const LAST_MONTH_NOTE = new Date(today.getFullYear(), today.getMonth() - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
const THIS_YEAR_NOTE = `Jan – ${today.toLocaleString('en-US', { month: 'short', year: 'numeric' })}`

export function AdminKpiCards({ kpis = {}, marginSummary = null, companyMarginPct = null, earningsOnly = false, className }) {
  return (
    <div className={cn('grid grid-cols-1 gap-4', earningsOnly ? 'sm:grid-cols-3' : 'sm:grid-cols-2 xl:grid-cols-5', className)}>
      {(earningsOnly ? KPI_CONFIG.slice(0, 3) : KPI_CONFIG).map((config, index) => (
        <StatCard
          key={config.key}
          index={index}
          label={config.title}
          value={config.value(kpis, marginSummary) ?? '—'}
          trend={config.key === 'todayEarning' && kpis.todayEarning ? `${kpis.todayEarning.changePct}%` : undefined}
          isUp={config.key === 'todayEarning' ? kpis.todayEarning?.isPositive : undefined}
          trendText={config.key === 'todayEarning' ? kpis.todayEarning?.comparisonText : undefined}
          trendDownClassName="text-[#B42318]"
          note={noteFor(config.key, companyMarginPct)}
          valueClassName="whitespace-nowrap text-[clamp(1rem,1.4vw,1.35rem)]"
          subtitle={config.subtitle}
          icon={config.icon}
          gradient={config.gradient}
          iconGradient={config.iconGradient}
        />
      ))}
    </div>
  )
}

export default AdminKpiCards
