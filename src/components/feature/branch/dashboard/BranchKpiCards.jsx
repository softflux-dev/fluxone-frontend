import { StatCard } from '@/components/shared/StatsCards'
import { cn } from '@/lib/utils'
import { useBranchKpiRows } from './useBranchKpiRows'

export function BranchKpiCards({ kpis = {}, className }) {
  const rows = useBranchKpiRows(kpis)
  return (
    <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6', className)}>
      {rows.map((row, index) => (
        <StatCard
          key={row.key}
          index={index}
          label={row.label}
          value={row.display}
          className="[&_span]:whitespace-normal"
          icon={row.icon}
        />
      ))}
    </div>
  )
}

export default BranchKpiCards
