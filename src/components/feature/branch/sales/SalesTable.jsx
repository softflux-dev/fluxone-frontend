import { useState } from 'react'
import { EmployeeDisplay, EmployeeTableCells, EmployeeTableHeaders } from '@/components/shared/EmployeeDisplay'
import { FileText, RotateCcw, CalendarDays } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { DateTimeLines } from '@/components/shared/DateTimeLines'
import { DataCard, ResponsiveDataShell } from '@/components/shared/ResponsiveDataShell'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { ActionIconButton } from '@/components/shared/ActionIconButton'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  TableActionsHead,
  TableActionsCell,
  TableGroupHead,
  TableSubHead,
  TablePagination,
} from '@/components/ui/table'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { displayHardwareRef, displaySaleRef } from '@/lib/formatDisplayId'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { cn } from '@/lib/utils'
import {
  formatFilterDateRange,
  itemQtyTotal,
  itemsLabel,
  moneyOrDash,
  primaryItemName,
  saleActionStatus,
  soldLines,
  splitReturnAndChange,
} from './salesTableUtils'

// Purple Sale ID 

function SaleIdBadge({ sale, onView }) {
  return (
    <div className="min-w-0 space-y-1">
      {sale.invoiceId && (
        <div className="truncate font-mono text-sm font-bold" title={sale.invoiceId}>{sale.invoiceId}</div>
      )}
      <div className="truncate font-mono text-xs font-semibold text-purple-800" title={displaySaleRef(sale)}>
        {displaySaleRef(sale)}
      </div>
      {sale.matchedInvoiceId && sale.matchedInvoiceId !== sale.invoiceId && (
        <div className="text-xs text-slate-600">Match <span className="font-mono">{sale.matchedInvoiceId}</span></div>
      )}
      {sale.documentRefs?.length > 1 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-slate-600">Invoice history ({sale.documentRefs.length})</summary>
          <ul className="space-y-1 py-1">
            {sale.documentRefs.map((document) => (
              <li key={document.invoiceId}>
                <button type="button" className="text-left text-purple-800 hover:underline" onClick={() => onView(document)}>
                  <span className="font-mono">{document.invoiceId}</span>{' '}
                  <span className="capitalize">{document.originalInvoiceId ? document.documentKind : 'Original sale'}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
// Item name (full, wraps up to 2 lines) + "N items". No icon.
function SaleItemsCell({ sale }) {
  const items = soldLines(sale)
  const qty = itemQtyTotal(items)
  const name = primaryItemName(items)
  const title = items.map((i) => i.name).filter(Boolean).join(', ') || name

  return (
    <div className="min-w-0 w-full">
      <p
        title={title}
        className="line-clamp-2 break-words text-sm font-semibold leading-snug text-slate-800"
      >
        {title}
      </p>
      <p className="mt-0.5 truncate text-xs text-slate-500">{itemsLabel(qty)}</p>
    </div>
  )
}

function StatusPill({ sale }) {
  const status = saleActionStatus(sale)
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset',
        status.className,
      )}
    >
      {status.label ?? status.key}
    </span>
  )
}

// BM sees sales made at a Local Admin (POS) price the IM has not approved / has rejected
const DISPUTE_TAGS = {
  pending: { label: 'Pending', className: 'border-amber-200 bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  approved: { label: 'Approved', className: 'border-emerald-200 bg-emerald-50 text-emerald-800', dot: 'bg-emerald-500' },
  rejected: { label: 'Rejected', className: 'border-red-200 bg-red-50 text-red-800', dot: 'bg-red-500' },
  superseded: { label: 'Overridden', className: 'border-slate-200 bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
}

function PriceDisputeTag({ sale }) {
  const tag = DISPUTE_TAGS[sale.priceDispute]
  if (!tag) return null
  return (
    <span
      className={cn(
        'mt-1.5 inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium leading-none',
        tag.className,
      )}
      title="Sold at a price changed on the POS and reviewed by the Inventory Manager"
    >
      <span className={cn('size-1.5 rounded-full', tag.dot)} />
      <span className="text-slate-600">Price dispute</span>
      <span className="font-bold">{tag.label}</span>
    </span>
  )
}


function ReturnCell({ sale, money }) {
  const { refunded, returnAmount } = splitReturnAndChange(sale)
  if (!refunded || returnAmount <= 0) {
    return <span className="text-slate-400">—</span>
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="text-slate-700">{money(returnAmount, sale.currency)}</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-100">
        <RotateCcw className="size-2.5" />
        Refund
      </span>
    </div>
  )
}

function ChangeCell({ sale, money }) {
  const { changeAmount } = splitReturnAndChange(sale)
  if (changeAmount <= 0) return <span className="text-slate-400">—</span>
  return <span className="text-slate-700">{money(changeAmount, sale.currency)}</span>
}

function SaleRowActions({ sale, onView, onExport }) {
  const [exporting, setExporting] = useState(false)

  async function handleExport() {
    setExporting(true)
    try {
      await onExport(sale)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="inline-flex items-center gap-1">
      <ActionIconButton action="view" label="View invoice" onClick={() => onView?.(sale)} />
      {onExport && (
        <ActionIconButton action="export" onClick={handleExport} disabled={exporting} aria-busy={exporting} />
      )}
    </div>
  )
}

function HardwareThumbnail({ src, name }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded border border-border bg-muted text-[10px] text-muted-foreground">
        <span className="sr-only">Hardware image: </span>N/A
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={name || 'Sale hardware'}
      onError={() => setFailed(true)}
      loading="lazy"
      className="size-8 shrink-0 rounded border border-border bg-muted object-cover"
    />
  )
}

function SaleDateTime({ sale, showHardware }) {
  if (!showHardware) {
    return <DateTimeLines value={sale.soldAt} className="whitespace-nowrap text-xs" />
  }

  const hardware = sale.hardware
  const sourceLabel = hardware?.source === 'assignment' ? 'Staff Management hardware assignment' : undefined

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <HardwareThumbnail key={hardware?.imageUrl} src={hardware?.imageUrl} name={hardware?.name} />
      <div className="min-w-0 space-y-0.5">
        <p className="font-mono text-xs font-semibold text-foreground" title={sourceLabel}>
          <span className="sr-only">Hardware ID </span>
          {hardware?.hardwareDisplayId ? displayHardwareRef(hardware) : 'N/A'}
        </p>
        <DateTimeLines value={sale.soldAt} className="whitespace-nowrap text-xs text-muted-foreground" />
      </div>
    </div>
  )
}

function SaleMobileCard({ sale, index, money, onView, onExport, showEmployeeColumns, showBranchSaleDetails }) {
  const tax = sale.tax_amount ?? sale.taxAmount
  const discount = sale.discount_amount ?? sale.discountAmount
  const cur = sale.currency
  // Zero amounts → "—" (nothing), not PKR 0
  const finalLabel = moneyOrDash(money, sale.finalAmount, cur)
  const paidLabel = moneyOrDash(money, sale.paidAmount, cur)
  const taxLabel = moneyOrDash(money, tax, cur)
  const discountLabel = moneyOrDash(money, discount, cur)

  return (
    <DataCard>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-slate-400">#{index}</p>
          <SaleIdBadge sale={sale} onView={onView} />
          <div className="pt-0.5 text-xs text-slate-600">
            <SaleDateTime sale={sale} showHardware={showBranchSaleDetails} />
          </div>
        </div>
        <div className="flex flex-col items-end">
          <StatusPill sale={sale} />
          <PriceDisputeTag sale={sale} />
        </div>
      </div>

      <div className="mt-3">
        <SaleItemsCell sale={sale} />
        {(showEmployeeColumns || showBranchSaleDetails) && (
          <EmployeeDisplay employee={sale.employee} className="mt-2" />
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-slate-400">Final</span>
          <p className="font-bold text-slate-900">{finalLabel}</p>
        </div>
        <div>
          <span className="text-slate-400">Paid</span>
          <p className="font-semibold text-slate-700">{paidLabel}</p>
        </div>
        <div>
          <span className="text-slate-400">Tax</span>
          <p className="text-slate-600">{taxLabel}</p>
        </div>
        <div>
          <span className="text-slate-400">Discount</span>
          <p className="text-slate-600">{discountLabel}</p>
        </div>
        <div>
          <span className="text-slate-400">Return</span>
          <div className="mt-0.5">
            <ReturnCell sale={sale} money={money} />
          </div>
        </div>
        <div>
          <span className="text-slate-400">Change</span>
          <p className="mt-0.5">
            <ChangeCell sale={sale} money={money} />
          </p>
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <SaleRowActions sale={sale} onView={onView} onExport={onExport} />
      </div>
    </DataCard>
  )
}

// Branch sales list — matches Transactions card layout (no Exchange column).
export function SalesTable({
  items = [],
  loading = false,
  page = 1,
  pageCount = 1,
  total = 0,
  pageSize = 8,
  onPageChange,
  onPageSizeChange,
  onView,
  onExport,
  sort,
  onSort,
  showEmployeeColumns = false,
  showBranchSaleDetails = false,
  filterFrom = '',
  filterTo = '',
  className,
}) {
  const { formatPlain, currency: tenantCurrency } = useCurrency()
  const list = Array.isArray(items) ? items : []
  const isEmpty = !loading && list.length === 0
  // Currency lives in the column header, cells are plain numbers
  const money = (val) => formatPlain(val)
  const rangeLabel = formatFilterDateRange(filterFrom, filterTo)
  const rowOffset = Math.max(0, (page - 1) * pageSize)

  const titleNode = <span>Sales Transactions</span>

  const rangeAction = rangeLabel ? (
    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-xs">
      <CalendarDays className="size-3.5 text-slate-400" />
      {rangeLabel}
    </span>
  ) : null

  return (
    <SurfaceCard
      className={cn('min-h-[400px]', className)}
      title={titleNode}
      description={`Currency: ${tenantCurrency} · POS and register transactions history`}
      actions={rangeAction}
    >
      {loading ? (
        <TableRowsSkeleton rows={6} />
      ) : isEmpty ? (
        <EmptyState
          icon={FileText}
          title="No transactions found"
          description="POS and register sales for this branch will show up here."
        />
      ) : (
        <ResponsiveDataShell
          mobile={list.map((sale, i) => (
            <SaleMobileCard
              showEmployeeColumns={showEmployeeColumns}
              showBranchSaleDetails={showBranchSaleDetails}
              key={sale.id}
              sale={sale}
              index={rowOffset + i + 1}
              money={money}
              onView={onView}
              onExport={onExport}
            />
          ))}
          desktop={
            <Table
              scroll={false}
              className={cn(
                'table-fixed min-w-[80rem]',
                showBranchSaleDetails && 'min-w-[92rem]',
                showEmployeeColumns && 'min-w-[114rem]',
              )}
            >
              <TableHeader>
                <TableRow>
                  <TableHead rowSpan={2} className="w-40 align-middle">Invoice ID / Sale ID</TableHead>
                  {showBranchSaleDetails && <TableHead rowSpan={2} className="w-52 align-middle">Employee</TableHead>}
                  <TableHead rowSpan={2} className={cn('align-middle', showBranchSaleDetails ? 'w-56' : 'w-40')}>
                    Date &amp; Time
                  </TableHead>
                  <TableHead rowSpan={2} className="w-[13rem] align-middle">Sale Items</TableHead>
                  {showEmployeeColumns && (
                    <EmployeeTableHeaders className="w-52 align-middle" sort={sort} onSort={onSort} rowSpan={2} />
                  )}
                  <TableGroupHead colSpan={6}>Amount</TableGroupHead>
                  <TableHead rowSpan={2} className="w-[12rem] align-middle">Status</TableHead>
                  <TableActionsHead sticky width={96} rowSpan={2} className="align-middle" />
                </TableRow>
                <TableRow>
                  <TableSubHead className="w-[6.5rem]">Tax</TableSubHead>
                  <TableSubHead className="w-[6.5rem]">Discount</TableSubHead>
                  <TableSubHead className="w-[6.5rem]">Final</TableSubHead>
                  <TableSubHead className="w-[6.5rem]">Paid</TableSubHead>
                  <TableSubHead className="w-[7rem]">Return</TableSubHead>
                  <TableSubHead className="w-[6.5rem]">Change</TableSubHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((sale) => {
                  const tax = sale.tax_amount ?? sale.taxAmount
                  const discount = sale.discount_amount ?? sale.discountAmount
                  const cur = sale.currency
                  // Zero → "—" so refunded / empty tax-discount don't show PKR 0
                  const taxLabel = moneyOrDash(money, tax, cur)
                  const discountLabel = moneyOrDash(money, discount, cur)
                  const finalLabel = moneyOrDash(money, sale.finalAmount, cur)
                  const paidLabel = moneyOrDash(money, sale.paidAmount, cur)
                  return (
                    <TableRow key={sale.id}>
                      <TableCell className="overflow-hidden">
                        <SaleIdBadge sale={sale} onView={onView} />
                      </TableCell>
                      {showBranchSaleDetails && (
                        <TableCell className="overflow-hidden">
                          <EmployeeDisplay employee={sale.employee} />
                        </TableCell>
                      )}
                      <TableCell className="overflow-hidden whitespace-nowrap text-xs text-slate-600">
                        <SaleDateTime sale={sale} showHardware={showBranchSaleDetails} />
                      </TableCell>
                      <TableCell className="overflow-hidden">
                        <SaleItemsCell sale={sale} />
                      </TableCell>
                      {showEmployeeColumns && <EmployeeTableCells employee={sale.employee} />}
                      <TableCell
                        className="max-w-[6.5rem] truncate whitespace-nowrap text-slate-600"
                        title={taxLabel}
                      >
                        {taxLabel}
                      </TableCell>
                      <TableCell
                        className="max-w-[6.5rem] truncate whitespace-nowrap text-slate-600"
                        title={discountLabel}
                      >
                        {discountLabel}
                      </TableCell>
                      <TableCell
                        className="max-w-[6.5rem] truncate whitespace-nowrap font-bold text-slate-900"
                        title={finalLabel}
                      >
                        {finalLabel}
                      </TableCell>
                      <TableCell
                        className="max-w-[6.5rem] truncate whitespace-nowrap text-slate-600"
                        title={paidLabel}
                      >
                        {paidLabel}
                      </TableCell>
                      <TableCell className="overflow-hidden">
                        <ReturnCell sale={sale} money={money} />
                      </TableCell>
                      <TableCell className="truncate whitespace-nowrap">
                        <ChangeCell sale={sale} money={money} />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start">
                          <StatusPill sale={sale} />
                          <PriceDisputeTag sale={sale} />
                        </div>
                      </TableCell>
                      <TableActionsCell sticky width={96}>
                        <SaleRowActions sale={sale} onView={onView} onExport={onExport} />
                      </TableActionsCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          }
        />
      )}

      {!isEmpty || loading ? (
        <TablePagination
          page={page}
          pageCount={pageCount}
          totalItems={total}
          pageSize={pageSize}
          loading={loading}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      ) : null}
    </SurfaceCard>
  )
}

export default SalesTable
