import { MovementHistoryTable } from '@/components/feature/control/MovementHistoryTable'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { TableThumbnail } from '@/components/shared/TableThumbnail'
import { displayItemCode } from '@/lib/formatDisplayId'
import { StockStatusBadge } from '@/components/shared/StockStatusBadge'
import { ActionIconButton } from '@/components/shared/ActionIconButton'

const columns = [
  {
    key: 'product',
    label: 'Product',
    render: (row) => (
      <div className="flex min-w-0 items-center gap-2.5">
        <TableThumbnail key={row.imageUrl} src={row.imageUrl} name={row.name} />
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground">{row.name}</p>
          <p className="select-all whitespace-nowrap font-mono text-xs font-semibold text-primary">
            {displayItemCode(row)}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'onHand',
    label: 'On hand',
    render: (row) => <span className="tabular-nums">{row.kind === 'bundle' && 'Can make '}{Number(row.quantity ?? 0)}</span>,
  },
  {
    key: 'threshold',
    label: 'Threshold point',
    render: (row) => <span className="tabular-nums font-semibold">{Number(row.reorderPoint ?? 0)}</span>,
  },
  {
    key: 'status',
    label: 'Status',
    render: (row) => <StockStatusBadge status={row.stockStatus || 'in'} />,
  },
]

// Manage Threshold tab — edit-only rows.
export function ThresholdTable({ items, loading, onEdit, className }) {
  const { slice, page, pageCount, total, pageSize, setPage, setPageSize } = useClientPagination(items)

  return (
    <MovementHistoryTable
      title="Manage thresholds"
      description="Thresholds for products and variants, and current bundle capacity"
      items={slice}
      pagination={{ page, pageCount, total, limit: pageSize }}
      onPageChange={setPage}
      onPageSizeChange={setPageSize}
      loading={loading}
      columns={columns}
      renderRowActions={(row) => row.kind === 'bundle' ? null : (
        <ActionIconButton action="edit" label="Edit" onClick={() => onEdit?.(row)} />
      )}
      emptyTitle="No threshold records"
      emptyHint="Products appear here once they exist in your catalog."
      className={className}
    />
  )
}
