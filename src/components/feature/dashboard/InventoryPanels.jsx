import { ProductIdentity } from './StockAlertsTable'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { Table, TableHeader, TableHead, TableBody, TableCell, TableRow, TablePagination } from '@/components/ui/table'
import { Link } from 'react-router-dom'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { PATHS } from '@/router/paths'
import { formatDateLine, formatTimeLine } from '@/lib/formatDateTime'

const link = 'inline-block mt-4 text-xs font-semibold text-primary hover:underline'
const empty = 'py-6 text-center text-sm text-muted-foreground'
const row = 'flex items-center gap-3 py-3 text-sm'
const panel = 'min-w-0 h-full'

function Item({ item }) {
  return (
    <span className="min-w-0 flex-1 break-words font-medium">
      {item.name}
      {item.variant && <span className="block text-xs text-muted-foreground">{item.variant}</span>}
    </span>
  )
}

export function OutOfStockList({ items = [] }) {
  const { page, setPage, pageSize, setPageSize, total, pageCount, slice } = useClientPagination(items)
  return (
    <SurfaceCard className={panel} title="Out-of-Stock List" description="Current stock by item and variant">
      {!items.length ? <p className={empty}>No out-of-stock items.</p> : (
        <>
          <div className="overflow-x-auto">
            <Table className="w-full min-w-[610px] table-fixed text-left text-sm">
              <TableHeader>
                <TableRow className="text-xs tracking-wide text-slate-500 uppercase">
                  <TableHead className="w-[46%] px-2 py-3 font-semibold">Name</TableHead>
                  <TableHead className="w-[27%] px-2 py-3 font-semibold">Code</TableHead>
                  <TableHead className="w-[27%] px-2 py-3 font-semibold">Out since</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slice.map(item => (
                  <TableRow key={item.id}>
                    <TableCell className="px-2 py-3">
                      <ProductIdentity row={{ ...item, name: [item.name, item.variant].filter(Boolean).join(' · ') }} />
                    </TableCell>
                    <TableCell className="truncate px-2 py-3 font-mono text-xs text-primary" title={item.code}>{item.code || '—'}</TableCell>
                    <TableCell className="px-2 py-3">
                      {item.outSince ? (
                        <time dateTime={item.outSince}>
                          {formatDateLine(item.outSince)}
                          <span className="block text-[11px] text-muted-foreground">{formatTimeLine(item.outSince)}</span>
                        </time>
                      ) : <span title="No recorded transition from positive stock">—</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <TablePagination page={page} pageCount={pageCount} totalItems={total} pageSize={pageSize}
            onPageChange={setPage} onPageSizeChange={setPageSize} />
        </>
      )}
    </SurfaceCard>
  )
}

const movementLabels = {
  in: 'Stock in', out: 'Stock out', adjustment: 'Adjustment', damaged: 'Damaged',
  expired: 'Expired', transfer: 'Transfer', other: 'Other',
}

export function RecentMovements({ items = [], periodLabel, showDate }) {
  return (
    <SurfaceCard className={panel} title="Recent Stock Movements" description={periodLabel}>
      {!items.length && <p className={empty}>No stock movements in this period.</p>}
      <ul className="divide-y divide-border">
        {items.map(item => {
          const amount = Number(item.quantity)
          const delta = ['out', 'damaged', 'expired'].includes(item.type) ? -Math.abs(amount) : amount
          const type = item.source === 'adjustment' && ['in', 'out'].includes(item.type) ? 'adjustment' : item.type
          return (
            <li key={item.id} className={row}>
              <time className="text-xs text-muted-foreground">
                {showDate && <span className="block">{formatDateLine(item.createdAt)}</span>}
                {formatTimeLine(item.createdAt)}
              </time>
              <Item item={item} />
              <span className="rounded-md bg-primary/5 px-2 py-1 text-xs font-medium text-primary">{movementLabels[type] || type}</span>
              <span className="text-right font-semibold tabular-nums">
                {delta > 0 && type !== 'transfer' ? '+' : ''}{delta.toLocaleString()}
                <span className="block text-xs font-normal text-muted-foreground">{item.scale}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <Link className={link} to={PATHS.inventory.control}>Open Stock Control →</Link>
    </SurfaceCard>
  )
}

const statuses = {
  pending: 'Pending', approved: 'Approved', received: 'Delivered', rejected: 'Rejected',
  partially_received: 'Partially received', cancelled: 'Cancelled',
}

const orderColors = {
  pending: 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300',
  approved: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
  received: 'bg-violet-50 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300',
  rejected: 'bg-rose-50 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300',
}

export function DemandStatus({ items = [], counts }) {
  return (
    <SurfaceCard title="Order Demand Requests" className={panel}>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(orderColors).map(([status, color]) => (
          <div key={status} className={`flex flex-col rounded-xl p-3 ${color}`}>
            <dt className="text-xs font-medium">{statuses[status]}</dt>
            <dd className="order-first text-xl font-bold tabular-nums">{counts?.[status] ?? 0}</dd>
          </div>
        ))}
      </dl>
      {!items.length && <p className={empty}>No order demand requests.</p>}
      <ul className="mt-2 divide-y divide-border">
        {items.slice(0, 3).map(order => (
          <li key={order.id}>
            <Link to={PATHS.inventory.ordersDetail(order.id)} className={row}>
              <span className="text-xs font-semibold text-primary">{order.ref}</span>
              <span className="min-w-0 flex-1 truncate" title={order.item}>{order.item}</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${orderColors[order.status] || 'bg-muted'}`}>
                {statuses[order.status] || order.status}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link className={link} to={PATHS.inventory.orders}>View all orders →</Link>
    </SurfaceCard>
  )
}

export function VariantUpdates({ items = [] }) {
  return (
    <SurfaceCard title="Custom Variants Awaiting Branch Manager" className={panel}>
      {!items.length && <p className={empty}>No custom variant notifications.</p>}
      <ul className="divide-y divide-border">
        {items.slice(0, 3).map(item => (
          <li key={item.id} className={row}>
            <div className="min-w-0 flex-1 break-words">
              <p className="font-medium">{item.product}</p>
              {item.additions?.map((addition, i) => (
                <p key={i} className="text-xs text-muted-foreground">
                  {[addition.typeName, addition.values?.filter(v => v.created).map(v => v.name).join(', ')].filter(Boolean).join(' · ')}
                </p>
              ))}
              <p className="mt-1 text-xs text-muted-foreground">
                Raised {formatDateLine(item.createdAt)}{item.manager && ` · Sent to ${item.manager}`}
              </p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.read ? orderColors.received : orderColors.pending}`}>
              {item.read ? 'Read' : 'Awaiting review'}
            </span>
          </li>
        ))}
      </ul>
    </SurfaceCard>
  )
}
