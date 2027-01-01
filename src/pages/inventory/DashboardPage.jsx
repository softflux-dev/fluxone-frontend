import { StockAvailabilityNote } from '@/components/shared/StockAvailabilityNote'
import { controlColumnsForTab } from '@/components/feature/control/controlTableColumns'
import { mapStockMovement, MOVEMENT_TYPES } from '@/lib/control/mapStockMovement'
import { StatCard } from '@/components/shared/StatsCards'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { ProductIdentity } from '@/components/feature/dashboard/StockAlertsTable'
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/table'
import { useState } from 'react'
import { PATHS } from '@/router/paths'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { PageHeader } from '@/components/shared/PageHeader'
import { SlowLoadingBanner, useSlowLoadingHint } from '@/components/shared/SlowLoadingBanner'
import { RefreshCw, Tags, CalendarDays, Boxes, PackageX, AlertTriangle } from 'lucide-react'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { useInventoryDashboard } from '@/hooks/inventory/useInventoryDashboard'

export function DashboardPage() {
  const { user } = useAuthSession()
  const [search] = useSearchParams()
  const { kpis, panels, loading, error, reload, updatedAt } = useInventoryDashboard()
  const slowHint = useSlowLoadingHint(loading)
  const widget = (key, label, content) =>
    panels.errors?.[key] ? (
      <section className={card} role="alert">
        <h2 className={heading}>{label}</h2>
        <p>{panels.errors[key]}</p>
        <button className={action} onClick={reload}>
          Retry
        </button>
      </section>
    ) : (
      content
    )
  if (search.get('focus') === 'alerts') return <Navigate replace to={paths.control + '?alerts=1'} />
  return (
    <div className="space-y-5 pb-8 sm:space-y-6">
      <MotionHeader>
        <PageHeader
          eyebrow={user?.branchName || 'Inventory Manager Portal'}
          title="Inventory Dashboard"
          description="What needs attention, what to reorder, and what has been moving."
          actions={
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {updatedAt && <span>Updated {time(updatedAt, panels.timeZone)}</span>}
              <button className={action} onClick={reload} disabled={loading}>
                <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} /> Refresh
              </button>
            </div>
          }
        />
      </MotionHeader>
      <SlowLoadingBanner show={slowHint} />
      {error ? (
        <p role="alert" className={card}>
          {error} <button onClick={reload}>Retry</button>
        </p>
      ) : !updatedAt ? (
        <div aria-busy="true" className="h-80 animate-pulse rounded-2xl bg-muted" />
      ) : (
        <MotionReveal amount={0.01}>
          <div className="space-y-5 text-sm tabular-nums">
            {widget('summary', 'Stock overview', <Summary k={kpis} panels={panels} />)}
            <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
              {widget('orders', 'Order demand requests', <Orders panels={panels} />)}
              {widget('tasks', 'Today’s tasks', <Tasks panels={panels} />)}
            </div>
            {widget(
              panels.errors?.summary ? 'summary' : 'attention',
              'Stock that needs action',
              <Attention k={kpis} panels={panels} />,
            )}
            <div className="grid gap-5 xl:grid-cols-2">
              {widget('losses', 'Damaged and expired', <Losses panels={panels} />)}
              {widget('movements', 'Recent stock movements', <Movements panels={panels} />)}
            </div>
          </div>
        </MotionReveal>
      )}
    </div>
  )
}

const paths = PATHS.inventory
const card = 'min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5'
const action =
  'inline-flex items-center gap-1.5 rounded-xl border border-border bg-card p-2 font-semibold text-primary hover:bg-accent'
const link = 'mt-4 inline-block text-xs font-semibold text-primary hover:underline'
const row = 'flex items-center gap-3 border-b border-border py-3 text-sm last:border-0'
const muted = 'block text-xs font-normal text-muted-foreground'
const heading = 'text-base font-semibold text-slate-900 sm:text-lg dark:text-slate-100'
const threshold = (status) => paths.control + '?tab=thresholds&status=' + status
const date = (value, timeZone) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone })
const time = (value, timeZone) =>
  new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })
const number = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })
const percent = (n, total) => (total ? Math.round((100 * n) / total) : 0)
const itemName = (p) => [p.name, p.variant].filter(Boolean).join(' · ')
const green = 'bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
const red = 'bg-rose-50 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300'
const amber = 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
const purple = 'bg-violet-50 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300'

function Summary({ k, panels }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {[
        [
          'Total items',
          number(k.totalItems) + ' SKUs',
          number(k.totalItems - k.variantCount) +
            ' single products · ' +
            number(k.variantCount) +
            ' variants',
          Boxes,
        ],
        [
          'Out of stock',
          number(k.outOfStock) + (k.outOfStock === 1 ? ' SKU' : ' SKUs'),
          <StockAvailabilityNote key="availability" skus={k.outOfStock} bundles={panels.unavailableBundles}>
            {percent(k.outOfStock, k.totalItems)}% of SKUs · {number(panels.stillSelling)} still selling
          </StockAvailabilityNote>,
          PackageX,
        ],
        ['Low stock', number(k.lowStock), 'At or below threshold point', AlertTriangle],
      ].map(([label, value, note, icon], index) => (
        <Link
          key={label}
          to={threshold(['all', 'out', 'low'][index])}
          className="min-w-0 rounded-2xl focus-visible:ring-2 focus-visible:ring-primary"
        >
          <StatCard
            label={label}
            icon={icon}
            index={index}
            value={value}
            note={note}
            className="h-full"
            valueClassName="break-words text-xl font-bold"
          />
        </Link>
      ))}
    </div>
  )
}

const statuses = [
  ['Pending', ['pending'], amber],
  ['Approved', ['approved', 'partially_received'], green],
  ['Delivered', ['received'], purple],
  ['Rejected', ['rejected'], red],
]
function Orders({ panels: { orders = [], orderCounts, timeZone } }) {
  const [filter, setFilter] = useState(null)
  const visible = orders.filter((o) => !filter || filter.includes(o.status)).slice(0, 3)
  return (
    <SurfaceCard className="min-w-0 h-full" bodyClassName="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className={heading}>Order demand requests</h2>
        <span className={muted}>Last 14 days · Select to filter</span>
      </div>
      <div className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {statuses.map(([title, keys, color]) => (
          <button
            key={title}
            aria-pressed={filter === keys}
            onClick={() => setFilter(filter === keys ? null : keys)}
            className={
              'rounded-xl p-3 text-left text-xs font-medium hover:brightness-95 aria-pressed:ring-2 aria-pressed:ring-primary ' +
              color
            }
          >
            <strong className="block text-xl">{number(orderCounts?.[keys[0]])}</strong>
            {title}
          </button>
        ))}
      </div>
      <div className="grow">
        {!visible.length && (
          <p className={muted}>
            No {filter ? statuses.find(([, keys]) => keys === filter)[0].toLowerCase() + ' ' : ''}requests in
            this period.
          </p>
        )}
        {visible.map((o) => (
          <Link key={o.id} className={row + ' hover:bg-primary/5'} to={paths.ordersDetail(o.id)}>
            <b className="text-primary">{o.ref}</b>
            <span className="min-w-0 flex-1 font-semibold">
              <span className="block truncate">{o.item}</span>
              <span className={muted}>
                {o.status === 'received'
                  ? 'Fully received'
                  : o.status === 'partially_received'
                    ? number(o.received) + ' of ' + number(o.quantity) + ' received'
                    : o.status === 'approved'
                      ? 'Nothing received yet'
                      : 'Raised ' + date(o.createdAt, timeZone)}
              </span>
            </span>
            <span
              className={
                'rounded-full px-2 py-1 capitalize ' +
                (statuses.find(([, keys]) => keys.includes(o.status))?.[2] || 'bg-muted')
              }
            >
              {o.status === 'received' ? 'Delivered' : o.status.replaceAll('_', ' ')}
            </span>
          </Link>
        ))}
      </div>
      <Link className={link} to={paths.orders}>
        View all orders →
      </Link>
    </SurfaceCard>
  )
}

function Tasks({ panels: p }) {
  const tasks = [
    p.priceChanges > 0 && [
      <Tags className="size-4" />,
      'Review price changes (' + number(p.priceChanges) + ')',
      'Price Conflict · Local Admin',
      paths.pricingApprovals,
      purple,
    ],
    p.dailyCount > 0 && [
      <CalendarDays className="size-4" />,
      'Set today’s prices (' + number(p.dailyCount) + ')',
      'Control · Daily price changes',
      paths.control + '?daily=1',
      amber,
    ],
    p.thresholdCount > 0 && [
      number(p.thresholdCount),
      'Review items at or below the threshold point',
      'Stock Control · All items needing action',
      threshold('action'),
      red,
    ],
    ...(p.followUps || []).map((o) => [
      '!',
      'Follow up ' + o.ref,
      'Demand requests · ' + o.item + ' · ' + number(o.remaining) + ' outstanding',
      paths.ordersDetail(o.id),
      red,
    ]),
  ].filter(Boolean)
  return (
    <SurfaceCard className="min-w-0 h-full">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className={heading}>Today’s tasks</h2>
        <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
          {number(p.taskCount)} to do
        </span>
        <span className={muted + ' ml-auto'}>{date(p.today + 'T12:00')}</span>
      </div>
      {!tasks.length && <p className={muted}>Nothing to do right now.</p>}
      <div className="max-h-72 overflow-auto">
        {tasks.map(([icon, title, note, to, color]) => (
          <Link key={to} to={to} className={row + ' hover:bg-primary/5'}>
            <b className={'min-w-8 rounded-lg p-2 text-center ' + color}>{icon}</b>
            <span className="min-w-0 flex-1 font-semibold">
              {title}
              <span className={muted + ' truncate'}>{note}</span>
            </span>
            <b className="text-primary">Open →</b>
          </Link>
        ))}
      </div>
    </SurfaceCard>
  )
}

function Attention({ k, panels }) {
  const [low, setLow] = useState(false)

  const items = (low ? panels.lowItems : panels.outItems) || []
  const total = k.totalItems
  const need = k.outOfStock + k.lowStock
  const groups = [
    ['Out of stock', k.outOfStock, '#dc3434'],
    ['Low stock', k.lowStock, '#e7a009'],
    ['In stock', total - need, '#269961'],
  ]
  const angle = (n) => (360 * n) / (total || 1)
  return (
    <SurfaceCard className="min-w-0 h-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={heading}>Stock that needs action</h2>
          <p className={muted}>Stock status across {number(total)} SKUs · Top 4 items to review</p>
        </div>
        <div className="flex rounded-full border border-border bg-muted p-1">
          {groups.slice(0, 2).map(([title, count], i) => (
            <button
              key={title}
              aria-pressed={low === !!i}
              onClick={() => {
                setLow(!!i)
              }}
              className={
                'rounded-full px-3 py-2 text-xs font-semibold ' +
                (low === !!i
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-card')
              }
            >
              {title} · {number(count)}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 grid gap-6 lg:grid-cols-[210px_1fr]">
        <div className="mx-auto w-52">
          <div
            className="mx-auto grid size-44 place-items-center rounded-full bg-muted"
            style={{
              background: total
                ? 'conic-gradient(#dc3434 ' +
                  angle(k.outOfStock) +
                  'deg,#e7a009 0 ' +
                  angle(need) +
                  'deg,#269961 0)'
                : undefined,
            }}
          >
            <div className="grid size-32 place-content-center rounded-full bg-card text-center">
              <b className="text-3xl">{number(need)}</b>
              <span className={muted}>need action</span>
            </div>
          </div>
          <div className="mt-3 space-y-1">
            {groups.map(([name, n, color]) => (
              <div key={name} className="flex items-center gap-2 text-xs">
                <span style={{ background: color }} className="size-2.5 rounded-full" />
                {name}
                <b className="ml-auto">{number(n)}</b>
                <span className="w-12 text-right text-muted-foreground">{percent(n, total)}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0">
          <div className="overflow-x-auto rounded-lg">
            <Table scroll={false} className="whitespace-nowrap text-left text-sm">
              <TableHeader>
                <TableRow className="text-xs tracking-wide uppercase">
                  {[
                    'Item',
                    ...(low ? [] : ['Out since']),
                    'Category',
                    ...(low ? ['Stock left', 'Threshold point'] : []),
                    'Requested',
                  ].map((h, i) => (
                    <TableHead
                      className={'px-2 py-3 font-semibold ' + (i > (low ? 1 : 2) ? 'text-right' : '')}
                      key={h}
                    >
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.slice(0, 4).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="px-2 py-3">
                      <Link className="hover:text-primary" to={paths.productsEdit(p.id)}>
                        <ProductIdentity
                          row={{ name: itemName(p), productDisplayId: p.code, imageUrl: p.imageUrl }}
                        />
                        {low && (
                          <span className={muted + ' mt-0.5 pl-12'}>
                            {percent(p.quantity, p.threshold)}% of threshold point
                          </span>
                        )}
                      </Link>
                    </TableCell>
                    {!low && (
                      <TableCell className="px-2 py-3">
                        {p.outSince ? (
                          <time dateTime={p.outSince}>{date(p.outSince, panels.timeZone)}</time>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                    )}
                    <TableCell className="px-2">{p.category || '—'}</TableCell>
                    {low && (
                      <>
                        <TableCell className="px-3 text-right font-semibold tabular-nums">
                          {number(p.quantity)}
                        </TableCell>
                        <TableCell className="px-3 text-right">{number(p.threshold)}</TableCell>
                      </>
                    )}
                    <TableCell className="px-3 text-right">
                      {p.requested ? number(p.requested) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {!items.length && (
              <p className="p-6 text-center text-muted-foreground">No items in this group.</p>
            )}
          </div>
          <Link className={link} to={threshold(low ? 'low' : 'out')}>
            See all {number(low ? k.lowStock : k.outOfStock)} {low ? 'low-stock' : 'out-of-stock'} items →
          </Link>
        </div>
      </div>
    </SurfaceCard>
  )
}

function Metric({ title, value, color }) {
  return (
    <div className={'flex-1 rounded-xl p-3 text-xs font-medium ' + color}>
      {title}
      <b className="block text-lg">{value}</b>
    </div>
  )
}

function Losses({ panels: { hasLosses, today, weeks = [], lossTotals: totals = {}, leaders = [] } }) {
  const now = new Date(today + 'T12:00')
  const peak = Math.max(1, ...weeks.map((w) => w.damaged + w.expired))
  return (
    <SurfaceCard className="min-w-0 h-full">
      <h2 className={heading}>Damaged and expired, {now.toLocaleString('en', { month: 'long' })}</h2>
      <p className={muted}>Units written off each week</p>
      <div className="my-4 flex gap-3">
        <Metric title="Damaged" value={number(totals.damaged)} color="bg-primary/10 text-primary" />
        <Metric title="Expired" value={number(totals.expired)} color={purple} />
      </div>
      <div className="flex gap-4 text-xs">
        <span>
          <span className="inline-block size-2 rounded-sm bg-primary" /> Damaged
        </span>
        <span>
          <span className="inline-block size-2 rounded-sm bg-violet-400" /> Expired
        </span>
      </div>
      <div className="mt-3 flex">
        {weeks.map((w, i) => (
          <div
            key={i}
            className="flex-1 text-center text-xs"
            title={number(w.damaged) + ' damaged · ' + number(w.expired) + ' expired'}
          >
            <div className="flex h-36 flex-col items-center justify-end border-b border-border">
              <b className="mb-1">{number(w.damaged + w.expired)}</b>
              <div
                className="w-1/2 max-w-14 rounded-t bg-violet-400"
                style={{ height: (110 * w.expired) / peak }}
              />
              <div className="w-1/2 max-w-14 bg-primary" style={{ height: (110 * w.damaged) / peak }} />
            </div>
            <span className="block py-2">
              {i * 7 + 1}–{Math.min(now.getDate(), i * 7 + 7)}
            </span>
          </div>
        ))}
      </div>
      <p className="rounded-lg bg-primary/5 p-2 text-xs">
        {hasLosses
          ? 'Most written off: ' +
            leaders.map((l) => l.name + ' (' + number(l.units) + ' ' + l.type + ')').join(', ')
          : 'No write-offs this month.'}
      </p>
      <Link className={link} to={paths.reports + '?tab=losses'}>
        Open Damaged &amp; Expired report →
      </Link>
    </SurfaceCard>
  )
}

const movementColumns = controlColumnsForTab(MOVEMENT_TYPES.ADJUSTMENT)
  .filter(({ key }) => ['product', 'when', 'ledgerKind', 'qty'].includes(key))
  .map((col) => ({ ...col, label: col.key === 'qty' ? 'Qty' : col.label }))

function Movements({ panels: { totals = {}, movements = [], timeZone } }) {
  const signed = (n) => (n > 0 ? '+' : '') + number(n)
  return (
    <SurfaceCard className="min-w-0 h-full">
      <h2 className={heading}>Recent stock movements</h2>
      <div className="my-4 flex gap-2">
        <Metric title="Stock in today" value={signed(totals.incoming)} color={green} />
        <Metric title="Sold today" value={signed(-totals.sold)} color={purple} />
        <Metric title="Adjusted today" value={signed(totals.adjusted)} color={amber} />
      </div>
      <Table className="min-w-[660px] table-fixed text-left text-sm">
        <TableHeader>
          <TableRow className="text-xs tracking-wide text-slate-400 uppercase">
            {movementColumns.map((col) => (
              <TableHead key={col.key} scope="col" className="px-2 py-2 font-semibold">
                {col.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {!movements.length && (
            <TableRow>
              <TableCell colSpan={movementColumns.length} className="py-6 text-center text-muted-foreground">
                No stock movements yet.
              </TableCell>
            </TableRow>
          )}
          {movements.map((m) => {
            const entry = mapStockMovement({
              ...m,
              productDisplayId: m.productDisplayId || m.product_display_id || m.displayId || m.itemCode || m.code,
              productName: itemName(m),
              movementType: m.type === 'in' ? 'Stock in' : m.type,
            })
            return (
              <TableRow key={m.id} className="hover:bg-slate-50/80">
                {movementColumns.map((col) => (
                  <TableCell key={col.key} className="px-2 py-3 align-middle break-words">
                    {col.key === 'when' ? (
                      <time className="whitespace-nowrap" dateTime={m.createdAt}>
                        {date(m.createdAt, timeZone)} - {time(m.createdAt, timeZone)}
                      </time>
                    ) : (
                      col.render(entry)
                    )}
                    {col.key === 'qty' && <span className={muted}>{m.scale}</span>}
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <Link className={link} to={paths.control + '?tab=adjustment'}>
        Open stock movement log →
      </Link>
    </SurfaceCard>
  )
}
