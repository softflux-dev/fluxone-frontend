import { EmployeeDisplay } from '@/components/shared/EmployeeDisplay'
import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'
import { ArrowLeft, X, Check, Receipt, RefreshCcw, Undo2, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { formatMoneyExact } from '@/lib/currency'
import { formatDateTimeInline, formatDateTimeParts } from '@/lib/formatDateTime'
import { invoiceAmounts, invoiceStatus } from '@/components/feature/branch/sales/salesTableUtils'
import { receiptDocument, receiptLineTotal, receiptPaymentRows } from '@/lib/salesReceipt'

const num = (v) => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

// Selected variant label + child product name (if the API sends them)
function itemExtras(item) {
  const variant = item.variant || item.variantLabel || item.variant_label || ''
  const child =
    item.childName ||
    item.child_name ||
    item.variantProductName ||
    item.childProductName ||
    ''
  return { variant, child: child && child !== item.name ? child : '' }
}

// Visual style per document type in the invoice list
const KIND_STYLES = {
  sale: {
    label: 'Sale',
    Icon: Receipt,
    wrap: 'bg-purple-100 text-purple-700',
    badge: 'bg-purple-50 text-purple-700 ring-purple-200',
  },
  exchange: {
    label: 'Exchange',
    Icon: RefreshCcw,
    wrap: 'bg-amber-100 text-amber-700',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  return: {
    label: 'Return',
    Icon: Undo2,
    wrap: 'bg-rose-100 text-rose-700',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
}

function kindStyle(entry) {
  const key = entry.originalInvoiceId ? String(entry.documentKind || '').toLowerCase() : 'sale'
  return KIND_STYLES[key] || KIND_STYLES.sale
}

function Dashed() {
  return <div className="my-3 border-t border-dashed border-slate-300" />
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-[12px] text-slate-800">
      <span>{label}</span>
      <span className="text-right">{value}</span>
    </div>
  )
}

// Invoice preview dialog: same design as the receipt image.
// Scrollable body with a hidden scrollbar; only a Print (PDF) button in the footer.
export function SalesInvoiceModal({
  open,
  sale,
  invoiceList = [],
  listTitle = '',
  onSelectDocument,
  onBackToList,
  showEmployee = false,
  company = {},
  policies = [],
  onClose,
  onPrint,
}) {
  const { currency: tenantCurrency } = useCurrency()
  const barcodeRef = useRef(null)

  const document = sale ? receiptDocument(sale) : null
  const barcodeValue = document?.barcode || ''

  useEffect(() => {
    if (!open || !barcodeValue) return
    // wait a tick so the dialog content (and the svg) is mounted
    const t = setTimeout(() => {
      if (!barcodeRef.current) return
      try {
        JsBarcode(barcodeRef.current, String(barcodeValue), {
          format: 'CODE128',
          width: 1.6,
          height: 40,
          displayValue: false,
          margin: 0,
        })
      } catch {
        // barcode is optional
      }
    }, 50)
    return () => clearTimeout(t)
  }, [open, barcodeValue])

  const cur = sale?.currency || tenantCurrency
  const money = (v) => formatMoneyExact(v, cur)

  const items = Array.isArray(sale?.items) ? sale.items : []
  const amounts = sale ? invoiceAmounts(sale) : null

  // Actual = lines before discount, Sub Total = Actual - Discount (same as the PDF)
  const discount = num(amounts?.discount)
  const subTotal = num(amounts?.subtotal)
  const actual = subTotal + discount
  const tax1 = num(amounts?.tax)
  const rounding = num(amounts?.rounding)
  const finalTotal = num(amounts?.final)
  const paymentStatus = invoiceStatus(sale)
  const activePolicies = (Array.isArray(policies) ? policies : []).filter(
    (p) => p.is_active !== false,
  )
  const parts = sale ? formatDateTimeParts(sale.soldAt) : { date: '', time: '' }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent
        className="flex max-h-[92vh] w-[94vw] max-w-md flex-col gap-0 overflow-hidden rounded-3xl border border-slate-200 bg-white p-0 shadow-2xl print:border-none print:shadow-none [&>button]:hidden"
      >
        {!sale && invoiceList.length > 0 ? (
          <>
            {/* Header */}
            <div className="relative shrink-0 border-b border-slate-100  from-purple-50 via-white to-white px-6 pt-6 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-2xl bg-purple-800 text-white shadow-md shadow-purple-800/25">
                    <Receipt className="size-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-lg font-semibold tracking-tight text-slate-900">
                      Invoices
                    </DialogTitle>
                    {listTitle ? (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Sale{' '}
                        <span className="font-mono font-medium text-slate-700">{listTitle}</span>
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => onClose?.()}
                  className="cursor-pointer rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* List */}
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 [scrollbar-width:thin]">
              <ul className="space-y-3">
                {invoiceList.map((entry) => {
                  const { label, Icon, wrap, badge } = kindStyle(entry)
                  return (
                    <li key={entry.invoiceId}>
                      <button
                        type="button"
                        onClick={() => onSelectDocument(entry)}
                        className="group flex w-full cursor-pointer items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-300 hover:bg-purple-50/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                      >
                        <span
                          className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${wrap}`}
                        >
                          <Icon className="size-5" />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">{label}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-inset ${badge}`}
                            >
                              {label}
                            </span>
                          </span>
                          {entry.soldAt ? (
                            <span className="mt-1 block text-xs text-slate-500">
                              {formatDateTimeInline(entry.soldAt)}
                            </span>
                          ) : null}
                        </span>

                        <span className="flex shrink-0 items-center gap-2">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-purple-800 transition group-hover:bg-white">
                            {entry.invoiceId}
                          </span>
                          <ChevronRight className="size-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-purple-700" />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-3">
              <span className="text-xs text-slate-500">
                {invoiceList.length} {invoiceList.length === 1 ? 'document' : 'documents'}
              </span>
              <span className="text-[11px] text-slate-400">Select one to view the receipt</span>
            </div>
          </>
        ) : sale ? (
          <>
            {/* Header: title + close */}
            <div className="flex shrink-0 items-center justify-between px-6 pt-5 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                {onBackToList ? (
                  <button
                    type="button"
                    aria-label="Back to invoices"
                    onClick={onBackToList}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-purple-800 hover:bg-purple-50"
                  >
                    <ArrowLeft className="size-4" />
                    Invoices
                  </button>
                ) : null}
                <DialogTitle className="truncate text-base font-semibold text-slate-800">
                  {document.label} {document.invoiceId || document.legacyReference || document.saleNumber}
                </DialogTitle>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => onClose?.()}
                className="cursor-pointer rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Scrollable receipt body (scrollbar hidden) */}
            <div
              className="min-h-0 flex-1 overflow-y-auto px-8 pb-5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {/* Company */}
              <div className="text-center">
                {company.logoUrl ? (
                  <img
                    src={company.logoUrl}
                    alt=""
                    className="mx-auto mb-3 max-h-16 max-w-[8rem] object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ) : null}
                <div className="text-[17px] font-bold text-slate-900">
                  {company.name || 'Company'}
                </div>
                {company.contactPhone ? (
                  <div className="text-[11px] text-slate-500">Tel:{company.contactPhone}</div>
                ) : null}
                <div className="mt-4 text-[15px] font-bold text-slate-900">{document.label} Receipt</div>
                <div className="text-[11px] tracking-widest text-slate-400">******</div>
              </div>

              {/* Meta */}
              <div className="mt-5 space-y-2">
                <Row label="Sale ID" value={document.saleNumber || '—'} />
                <Row label="Invoice ID" value={document.invoiceId || '—'} />
                {document.legacyReference && <Row label="Legacy reference" value={document.legacyReference} />}
                {document.originalInvoiceId && <Row label="Original Invoice ID" value={document.originalInvoiceId} />}
                <Row label="Date" value={formatDateTimeInline(sale.soldAt) || parts.date} />
                <Row label="Time" value={parts.time} />
                {showEmployee ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs">Cashier</span>
                    <EmployeeDisplay employee={sale.employee} />
                  </div>
                ) : <Row label="Cashier" value={sale.cashierName || '—'} />}
              </div>

              <Dashed />

              {/* Items */}
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="text-slate-900">
                    <th className="pb-2 font-bold">Item</th>
                    <th className="w-12 pb-2 text-center font-bold">Qty</th>
                    <th className="w-24 pb-2 text-right font-bold">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i, idx) => {
                    const { variant, child } = itemExtras(i)
                    return (
                      <tr
                        key={i.id || idx}
                        className="border-t border-dashed border-slate-300 align-top"
                      >
                        <td className="py-2.5 pr-2 text-slate-800">
                          <div className="font-medium break-words">{i.name || 'Item'}</div>
                          {child ? (
                            <div className="text-[11px] break-words text-slate-600">{child}</div>
                          ) : null}
                          {variant ? (
                            <div className="text-[11px] break-words text-slate-500">
                              ({variant})
                            </div>
                          ) : null}
                        </td>
                        <td className="py-2.5 text-center text-slate-800">
                          {Number(i.quantity || 0)}
                        </td>
                        <td className="py-2.5 text-right text-slate-800">
                            {money(receiptLineTotal(sale, i))}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              <Dashed />

              {/* Totals */}
              <div className="space-y-2">
                <Row label="Actual Amount" value={money(actual)} />
                <Row label="Discount" value={money(discount)} />
                <Row label="Sub Total" value={money(subTotal)} />
                <Row label="Tax 1" value={money(tax1)} />
                <Row label="Tax 2" value={money(0)} />
                {sale.invoiceId && document.kind === 'exchange' && (
                  <Row label="Tax reversed" value={money(tax1 - Number(sale.netTax))} />
                )}
                <Row label="Rounding" value={money(rounding)} />
              </div>

              <div className="mt-3 flex justify-between rounded-sm bg-slate-200 px-3 py-2 text-[14px] font-bold text-slate-900">
                <span>{document.kind === 'exchange' ? 'Replacement total' : document.kind === 'return' ? 'Refund total' : 'Total'}</span>
                <span>{money(finalTotal)}</span>
              </div>

              {/* Payment */}
              <div className="mt-4 space-y-2">
                <div className="text-[13px] font-bold text-slate-900">Payment</div>
                {sale.invoiceDetails?.paymentMethod && <Row label="Method" value={sale.invoiceDetails.paymentMethod} />}
                {receiptPaymentRows(sale).map(([label, value]) => <Row key={label} label={label} value={money(value)} />)}
              </div>

              <Dashed />

              <div className="flex items-center justify-between text-[12px]">
                <span className="text-slate-800">Payment Status</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${paymentStatus.className}`}
                >
                  <span
                    className={`flex size-4 items-center justify-center rounded-full text-white ${paymentStatus.iconClassName}`}
                  >
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  {paymentStatus.label}
                </span>
              </div>

              {/* Policies */}
              {activePolicies.length ? (
                <>
                  <Dashed />
                  <div className="text-[13px] font-bold text-slate-900">POLICIES</div>
                  <div className="mt-2 space-y-2.5">
                    {activePolicies.map((p, idx) => (
                      <div key={p.id || idx}>
                        <div className="text-[12px] font-bold text-slate-900">{p.name}</div>
                        <p className="text-[11px] leading-relaxed break-words text-slate-500">
                          {p.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}

              {/* Thank you + barcode */}
              <div className="mt-6 text-center">
                <div className="text-[15px] font-bold text-slate-900">THANK YOU!</div>
                <div className="text-[11px] text-slate-500">For your purchase and trust.</div>
                {barcodeValue ? (
                  <>
                    <svg ref={barcodeRef} className="mx-auto mt-3 h-12 max-w-full" />
                    <div className="mt-1 text-[12px] text-slate-700">
                      Receipt No: {barcodeValue}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Type: {document.label}
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            {/* Fixed footer: only the Print button */}
            <div className="flex shrink-0 items-center border-t border-slate-200 bg-white px-6 py-4">
              <Button type="button" variant="brand" onClick={onPrint}>
                Print (PDF)
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default SalesInvoiceModal