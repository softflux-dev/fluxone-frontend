import { useState } from 'react'
import { Link } from 'react-router-dom'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Button } from '@/components/ui/button'
import { DemandRequestRejectDialog } from '@/components/feature/branch/demand-requests/DemandRequestRejectDialog'
import { apiClient } from '@/api/api'
import { useAppDispatch } from '@/rtk/hooks'
import { approveOrder, rejectOrder } from '@/rtk/features/orders/ordersSlice'
import { toastError, toastSuccess } from '@/lib/toast'
import { employeeDisplayId } from '@/lib/employeeDisplay'
import { displayOrderRef } from '@/lib/formatDisplayId'
import { formatDateLine } from '@/lib/formatDateTime'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { PATHS } from '@/router/paths'
import { useBranchKpiRows } from './useBranchKpiRows'

function personLabel(employee, fallback) {
  const id = employeeDisplayId(employee)
  return (employee?.fullName || fallback) + (id === '—' ? '' : ` (${id})`)
}

function requestRows(requests, health) {
  const { leave, demand, variant } = requests ?? {}
  const orderRef = displayOrderRef(demand)
  const orderPath = PATHS.branch.inventory + '?tab=demand'
  return [
    {
      key: 'leave', request: leave, count: requests?.staffLeaves,
      title: leave ? `Leave request · ${personLabel(leave.employee, 'Staff')}` : 'Leave requests',
      detail: leave ? `${leave.employee?.designation || 'Staff'} · ${periodLabel(leave)}` : 'No pending staff leave requests',
      to: PATHS.branch.leaves + '?tab=staff',
    },
    {
      key: 'demand', request: demand, count: health?.purchaseOrdersAwaitingApproval,
      title: demand ? `Order demand ${orderRef === '—' ? demand.orderNumber : orderRef}` : 'Order demand requests',
      detail: demand ? [`Raised by ${personLabel(demand.creator, 'Inventory Manager')}`, demand.creator?.designation].filter(Boolean).join(' · ') : 'No pending purchase orders',
      to: orderPath,
      preview: demand ? orderPath + '&highlight=' + encodeURIComponent(demand.id) : orderPath,
    },
    {
      key: 'variant', count: requests?.unreadVariantAlerts,
      title: variant ? `New custom variant · ${variant.product || 'Product'}` : 'Custom variants',
      detail: variant ? `Raised by ${variant.creator || 'Inventory Manager'} · Unread alert` : 'No unread variant alerts',
      to: PATHS.branch.notifications,
    },
  ]
}

export function PendingRequests({ requests, health, loading, reload }) {
  const dispatch = useAppDispatch()
  const [busy, setBusy] = useState(false)
  const [rejectTarget, setRejectTarget] = useState(null)

  async function decide(kind, id, status, rejectionNotes) {
    if (busy || loading) return
    setBusy(true)
    try {
      if (kind === 'leave') {
        const result = await apiClient.put(`/branch/leaves/${id}`, { status })
        if (!result.success) throw new Error(result.error || 'Could not update leave')
      } else {
        const action = status === 'approved' ? approveOrder(id) : rejectOrder({ id, rejectionNotes })
        await dispatch(action).unwrap()
      }
      setRejectTarget(null)
      toastSuccess(`Request ${status}`)
      await reload()
    } catch (error) {
      toastError(error?.message || (typeof error === 'string' ? error : 'Could not update request'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SurfaceCard title="Pending Requests" className="flex h-full flex-col sm:p-6" bodyClassName="flex flex-1 flex-col">
      {!requests ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">
          {loading ? 'Loading requests…' : 'Requests unavailable.'}
        </p>
      ) : (
        <ul className="grid flex-1 gap-3">
          {requestRows(requests, health).map(({ key, request, title, detail, count, to, preview }) => (
            <li key={key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div className="min-w-0 flex-1 basis-56 break-words">
                <Link to={preview || to} className="font-semibold text-foreground hover:text-primary hover:underline">{title}</Link>
                <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
                {count > 1 && (
                  <Link to={to} className="text-xs font-semibold text-primary hover:underline">
                    {key === 'variant' ? `${count} unread alerts` : `View all · ${count} pending`}
                  </Link>
                )}
              </div>
              {request ? (
                <div className="flex gap-2">
                  <Button type="button" variant="brand" disabled={busy || loading}
                    onClick={() => decide(key, request.id, 'approved')}>Approve</Button>
                  <Button type="button" variant="outline" disabled={busy || loading}
                    onClick={() => key === 'demand' ? setRejectTarget(request) : decide(key, request.id, 'rejected')}>Reject</Button>
                </div>
              ) : (
                <Button variant="outline" asChild><Link to={to}>{count ? 'Review' : 'View all'}</Link></Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <DemandRequestRejectDialog open={!!rejectTarget} order={rejectTarget} loading={busy}
        onOpenChange={open => { if (!open) setRejectTarget(null) }}
        onConfirm={notes => decide('demand', rejectTarget.id, 'rejected', notes)} />
    </SurfaceCard>
  )
}

function periodLabel({ from, to, startDate, endDate }, includeYear = true) {
  const first = from || startDate
  const last = to || endDate
  const day = date => {
    const label = formatDateLine(date.slice(0, 10) + 'T12:00:00')
    return includeYear ? label : label.replace(/ [0-9]{4}$/, '')
  }
  return first === last ? day(first) : day(first) + ' – ' + day(last)
}

function Change({ row, prior, current }) {
  const delta = row.value - prior
  if (!delta) return <span className="text-muted-foreground">0.0%</span>
  const improved = row.key === 'totalReturns' ? delta < 0 : delta > 0
  const stored = { totalSales: current.salesChangePct, profit: current.profitChangePct }
  const percent = prior > 0 ? stored[row.key] : undefined
  return (
    <span className={improved ? 'whitespace-nowrap font-semibold text-emerald-700' : 'whitespace-nowrap font-semibold text-red-600'}>
      {delta > 0 ? '▲ ' : '▼ '}
      {prior === 0 ? 'From zero' : Math.abs(percent ?? (delta / Math.abs(prior)) * 100).toFixed(1) + '%'}
    </span>
  )
}

function amount(row) {
  return row.value.toLocaleString('en-US', { maximumFractionDigits: row.money ? 2 : 0 })
}

export function PeriodComparison({ current, previous, range, loading }) {
  const [expanded, setExpanded] = useState(false)
  const { currency } = useCurrency()
  const rows = useBranchKpiRows(current)
  const priorRows = useBranchKpiRows(previous ?? {})
  const measures = ['grossSales', 'saleCount', 'averageSaleValue', 'profit']
  if (expanded) measures.push('totalSales', 'totalReturns')
  const ready = previous && range?.from && range?.to
  const singleDay = ready && range.from === range.to
  const showYear = ready && range.to.slice(0, 4) !== previous.from.slice(0, 4)

  return (
    <SurfaceCard title={singleDay ? 'Comparison with previous day' : 'Comparison with previous period'} className="h-full sm:p-6">
      {!ready ? (
        <p className="py-10 text-center text-sm text-muted-foreground" role="status">
          {loading ? 'Loading comparison…' : 'Comparison unavailable for this period.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm tabular-nums">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th scope="col" className="py-3 text-left font-medium">Measure</th>
                <th scope="col" className="px-2 py-3 font-medium">{periodLabel(range, showYear)}</th>
                <th scope="col" className="px-2 py-3 font-medium">{periodLabel(previous, showYear)}</th>
                <th scope="col" className="py-3 font-medium">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {measures.map(key => {
                const row = rows.find(item => item.key === key)
                const prior = priorRows.find(item => item.key === key)
                return (
                <tr key={row.key}>
                  <th scope="row" className="py-3 text-left font-medium">{key === 'averageSaleValue' ? 'Average Sale' : row.label}{row.money && ` (${currency})`}</th>
                  <td className="px-2">{amount(row)}</td>
                  <td className="px-2">{amount(prior)}</td>
                  <td><Change row={row} prior={prior.value} current={current} /></td>
                </tr>
                )
              })}
            </tbody>
          </table>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className="mt-3 cursor-pointer text-sm font-semibold text-primary hover:underline">
            {expanded ? 'Show less' : 'Show net sales and returns'}
          </button>
        </div>
      )}
    </SurfaceCard>
  )
}
