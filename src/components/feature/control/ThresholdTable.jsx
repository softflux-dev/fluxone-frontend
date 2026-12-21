import { MovementHistoryTable } from '@/components/feature/control/MovementHistoryTable'
import { TableThumbnail } from '@/components/shared/TableThumbnail'
import { displayItemCode } from '@/lib/formatDisplayId'
import { cn } from '@/lib/utils'
import { ActionIconButton } from '@/components/shared/ActionIconButton'

const STATUS_META = {
  in: { label: 'In stock', className: 'bg-emerald-50 text-emerald-700' },
  low: { label: 'Low stock', className: 'bg-amber-50 text-amber-700' },
  out: { label: 'Out of stock', className: 'bg-red-50 text-red-700' },
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.in
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold',
        meta.className,
      )}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" />
      {meta.label}
    </span>
  )
}

const columns = [
  {
    key: 'product',
    label: 'Product',
    render: (row) => (
      <div className="flex min-w-0 items-center gap-2.5">
        <TableThumbnail key={row.imageUrl} src={row.imageUrl} name={row.name} />
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground">{row.name}</p>
          <p className="select-all whitespace-nowrap font-mono text-xs font-semibold text-primary">{displayItemCode(row)}</p>
        </div>
      </div>
    ),
  },
  {
    key: 'onHand',
    label: 'On hand',
    render: (row) => <span className="tabular-nums">{Number(row.quantity ?? 0)}</span>,
  },
  {
    key: 'threshold',
    label: 'Threshold',
    render: (row) => (
      <span className="tabular-nums font-semibold">{Number(row.reorderPoint ?? 0)}</span>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    render: (row) => <StatusBadge status={row.stockStatus || 'in'} />,
  },
]

// Manage Threshold tab — edit-only rows.
export function ThresholdTable({
  items,
  loading,
  onEdit,
  className,
}) {
  return (
    <MovementHistoryTable
      title="Manage thresholds"
      description="Reorder points for products and variant SKUs"
      items={items}
      loading={loading}
      columns={columns}
      renderRowActions={(row) => (
    <ActionIconButton action="edit" label="Edit" onClick={() => onEdit?.(row)} />
      )}
      emptyTitle="No threshold records"
      emptyHint="Products appear here once they exist in your catalog."
      className={className}
    />
  )
}

export default ThresholdTable
