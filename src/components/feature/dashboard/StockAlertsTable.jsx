import { Link } from 'react-router-dom'
import { PATHS } from '@/router/paths'
import { memo } from 'react'
import { Bell } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { ProductImageCell } from '@/components/feature/products/ProductStatusToggle'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  TablePagination,
} from '@/components/ui/table'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { sourceLabel, STOCK_STATUS_META } from '@/lib/inventory/mapInventoryDashboard'
import { cn } from '@/lib/utils'

function displayAlertId(row = {}) {
  return row.productDisplayId || '—' // the alert is about a product: show its stored Item ID
}

export function ProductIdentity({ row }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <ProductImageCell src={row.imageUrl} name={row.name} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground" title={row.name}>{row.name}</p>
        <p className="mt-0.5 font-mono text-xs text-primary">{displayAlertId(row)}</p>
      </div>
    </div>
  )
}

function StatusBadge({ status }) {
  const meta = STOCK_STATUS_META[status] || STOCK_STATUS_META.in
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1',
        meta.bg,
        meta.text,
        meta.ring,
      )}
    >
      {meta.label}
    </span>
  )
}

function StockAlertsTableComponent({
  items = [],
  loading = false,
  pagination,
  onPageChange,
  onPageSizeChange,
  highlightId = '',
  className,
}) {
  const list = Array.isArray(items) ? items : []
  const isEmpty = !loading && list.length === 0
  const page = pagination?.page || 1
  const pageCount = Math.max(1, pagination?.pageCount || 1)
  const total = pagination?.total ?? list.length
  const pageSize = pagination?.limit || 8

  return (
    <SurfaceCard
      actions={<Link className="text-xs font-semibold text-primary hover:underline" to={PATHS.inventory.ordersGenerate}>Generate order →</Link>}
      className={cn(highlightId && 'ring-2 ring-purple-300', className)}
      title="Stock Alerts & Requests"
      description="Live stock alerts and open branch requests"
    >
      {loading ? (
        <TableRowsSkeleton rows={5} />
      ) : isEmpty ? (
        <EmptyState
          icon={Bell}
          title="No alerts right now"
          description="Branch manager alerts and requests will appear here when raised."
          compact
        />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 overflow-hidden md:hidden">
            {list.map((row) => (
              <article
                key={row.id}
                className={cn(
                  'cursor-pointer rounded-xl border border-border bg-slate-50/60 px-3 py-3 transition-colors hover:bg-white hover:shadow-sm',
                  highlightId === row.id && 'ring-2 ring-purple-300 bg-purple-50/50',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <ProductIdentity row={row} />
                  <StatusBadge status={row.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600">
                    Remaining Number{' '}
                    <span className="font-bold text-slate-900">{row.remainingNumber}</span>
                    {row.source !== 'branch_request' && <span className="ml-2">Min {row.reorderPoint}</span>}
                  </span>
                  <span className="truncate text-slate-500">{sourceLabel(row.source)}</span>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop table — TL columns */}
          <div className="hidden overflow-x-auto md:block">
            <Table className="w-full min-w-[610px] table-fixed text-left text-sm">
              <TableHeader>
                <TableRow className="text-xs tracking-wide text-slate-500 uppercase">
                  <TableHead className="w-[44%] px-2 py-3 font-semibold">Name</TableHead>
                  <TableHead className="w-[18%] px-2 py-3 font-semibold">Remaining</TableHead>
                  <TableHead className="w-[21%] px-2 py-3 font-semibold">Status</TableHead>
                  <TableHead className="w-[17%] px-2 py-3 font-semibold">
                    Source
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((row) => (
                  <TableRow
                    key={row.id}
                    className={cn(
                      'cursor-pointer hover:bg-slate-50/80',
                      highlightId === row.id && 'bg-purple-50/70',
                    )}
                  >
                    <TableCell className="px-2 py-3">
                      <ProductIdentity row={row} />
                    </TableCell>
                    <TableCell className="px-2 py-3 tabular-nums text-slate-800">
                      {row.remainingNumber}
                      {row.source !== 'branch_request' && <span className="block text-[11px] text-muted-foreground">Min {row.reorderPoint}</span>}
                    </TableCell>
                    <TableCell className="px-2 py-3">
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell
                      className="px-2 py-3 text-xs text-slate-600"
                      title={sourceLabel(row.source)}
                    >
                      {sourceLabel(row.source)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <TablePagination
            page={page}
            pageCount={pageCount}
            totalItems={total}
            pageSize={pageSize}
            loading={loading}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />

        </>
      )}
    </SurfaceCard>
  )
}

export const StockAlertsTable = memo(StockAlertsTableComponent)
