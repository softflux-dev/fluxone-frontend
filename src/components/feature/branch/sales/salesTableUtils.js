import { invoiceSettlement } from '@/lib/salesReceipt'

export function soldLines(sale) {
  if (sale?.invoiceId) {
    return (sale.items || []).filter((item) => sale.documentKind === 'return' ? item.isReturned : !item.isReturned)
  }
  return (sale?.items || []).filter((i) => !i.isExchange)
}

export function itemQtyTotal(items) {
  return items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0)
}

export function itemsLabel(count) {
  const n = Number(count) || 0
  return n === 1 ? '1 item' : `${n} items`
}

export function primaryItemName(items) {
  if (!items.length) return '—'
  if (items.length === 1) return items[0].name || '—'
  return items.map((i) => i.name).filter(Boolean).join(', ') || '—'
}

export function moneyNum(value) {
  const n = parseFloat(value)
  return Number.isFinite(n) ? n : 0
}

// PKR 0 / empty → "—" (nothing); otherwise formatted money string
export function moneyOrDash(formatMoney, value, currency) {
  if (moneyNum(value) <= 0) return '—'
  return formatMoney(value, currency)
}

// Legacy returns use the same reported refund as the dashboard and receipt.
function legacyRefund(sale) {
  const recorded = moneyNum(sale.refundAmount) || moneyNum(sale.returnAmount ?? sale.return_amount)
  if (recorded || sale.status !== 'refunded') return recorded
  return moneyNum(sale.finalAmount ?? sale.final_amount) ||
    r2(soldLines(sale).reduce((sum, line) => sum + moneyNum(line.lineTotal), 0))
}

export function splitReturnAndChange(sale) {
  const settlement = invoiceSettlement(sale)
  if (settlement) {
    return {
      refunded: sale.documentKind === 'return' || settlement.cashBack > 0,
      returnAmount: settlement.cashBack,
      changeAmount: settlement.change,
    }
  }
  const amount = moneyNum(sale?.returnAmount ?? sale?.return_amount)
  const status = String(sale?.status || '').toLowerCase()
  if (status === 'refunded' || status === 'partial_refund') {
    return {
      refunded: true,
      returnAmount: legacyRefund(sale),
      changeAmount: 0,
    }
  }
  // Change = cash tendered − total. Older rows may only carry the stored change in return_amount.
  const paidValue = sale?.paidAmount ?? sale?.paid_amount
  const total = moneyNum(sale?.finalAmount ?? sale?.final_amount)
  const changeAmount =
    paidValue == null ? (amount > 0 ? amount : 0) : Math.max(0, moneyNum(paidValue) - total)
  return {
    refunded: false,
    returnAmount: 0,
    changeAmount,
  }
}

const r2 = (n) => Math.round(n * 100) / 100

// Numbers for the invoice dialog. The POS/cloud zero the header of a fully returned sale (so revenue
// stays net) and older rows had subtotal 0 — rebuild from the sale lines instead of showing $0.
export function invoiceAmounts(sale) {
  if (sale?.invoiceId) {
    const final = moneyNum(sale.invoiceDetails?.replacementTotal ?? sale.finalAmount)
    const tax = sale.documentKind === 'return' ? -moneyNum(sale.netTax ?? -sale.taxAmount) : moneyNum(sale.taxAmount)
    const subtotal = moneyNum(sale.subtotal ?? final - tax)
    return { subtotal, tax, discount: moneyNum(sale.discountAmount), final, rounding: r2(final - subtotal - tax) }
  }
  const final = moneyNum(sale?.finalAmount)
  const refunded = sale?.status === 'refunded'
  if (final > 0) {
    const tax = moneyNum(sale?.taxAmount ?? sale?.tax_amount)
    const discount = moneyNum(sale?.discountAmount ?? sale?.discount_amount)
    const head = moneyNum(sale?.subtotal)
    const subtotal = head > 0 ? head : r2(final - tax)
    return { subtotal, tax, discount, final: refunded ? legacyRefund(sale) : final, rounding: r2(final - subtotal - tax) }
  }
  const lines = refunded ? soldLines(sale) : sale?.items || []
  const sum = (pick) => r2(lines.reduce((s, i) => s + pick(i), 0))
  const gross = sum((i) => moneyNum(i.quantity) * moneyNum(i.unitPrice))
  const discount = sum((i) => moneyNum(i.discountAmount))
  const tax = sum((i) => moneyNum(i.taxAmount))
  const total = sum((i) => moneyNum(i.lineTotal))
  const subtotal = r2(gross - discount)
  return { subtotal, tax, discount, final: refunded ? legacyRefund(sale) : total, rounding: r2(total - subtotal - tax) }
}

const invoiceStatusStyles = {
  void: {
    label: 'Void',
    className: 'bg-slate-100 text-slate-700',
    iconClassName: 'bg-slate-500',
    backgroundColor: [241, 245, 249],
    textColor: [71, 85, 105],
  },
  refunded: {
    label: 'Refunded',
    className: 'bg-rose-100 text-rose-700',
    iconClassName: 'bg-rose-600',
    backgroundColor: [255, 228, 230],
    textColor: [190, 18, 60],
  },
  partialRefund: {
    label: 'Partially Refunded',
    className: 'bg-orange-100 text-orange-800',
    iconClassName: 'bg-orange-600',
    backgroundColor: [255, 237, 213],
    textColor: [194, 65, 12],
  },
  pending: {
    label: 'Pending',
    className: 'bg-amber-100 text-amber-800',
    iconClassName: 'bg-amber-500',
    backgroundColor: [254, 243, 199],
    textColor: [146, 64, 14],
  },
  paid: {
    label: 'Paid',
    className: 'bg-emerald-100 text-emerald-700',
    iconClassName: 'bg-emerald-600',
    backgroundColor: [209, 250, 229],
    textColor: [4, 120, 87],
  },
}

export function invoiceStatus(sale) {
  const status = String(sale?.status || '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (status === 'void') return invoiceStatusStyles.void
  if (status === 'refunded') return invoiceStatusStyles.refunded
  if (status === 'partial_refund' || status === 'partially_refunded') {
    return invoiceStatusStyles.partialRefund
  }
  if (status === 'pending') return invoiceStatusStyles.pending
  if (sale?.invoiceId && sale.documentKind === 'exchange') {
    return { ...invoiceStatusStyles.paid, label: 'Exchanged' }
  }

  const total = invoiceAmounts(sale).final
  const paidValue = sale?.paidAmount ?? sale?.paid_amount
  const paid = paidValue == null ? total : moneyNum(paidValue)
  return paid < total ? invoiceStatusStyles.pending : invoiceStatusStyles.paid
}

// Actions pill: Refunded | Change (cash back) | Completed
export function saleActionStatus(sale) {
  if (sale?.invoiceId && sale.documentKind === 'exchange') {
    return { key: 'exchange', label: 'Exchanged', className: 'bg-violet-50 text-violet-700 ring-violet-200' }
  }
  const { refunded, changeAmount } = splitReturnAndChange(sale)
  if (refunded) {
    return {
      key: 'refunded',
      label: 'Refunded',
      className: 'bg-rose-50 text-rose-700 ring-rose-200',
    }
  }
  if (changeAmount > 0) {
    return {
      key: 'change',
      label: 'Change',
      className: 'bg-amber-50 text-amber-800 ring-amber-200',
    }
  }
  return {
    key: 'completed',
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  }
}

export function formatFilterDateRange(from, to) {
  if (!from && !to) return null
  const fmt = (iso) => {
    if (!iso) return null
    const d = new Date(`${iso}T00:00:00`)
    if (Number.isNaN(d.getTime())) return iso
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }
  const a = fmt(from)
  const b = fmt(to)
  if (a && b) return `${a} - ${b}`
  return a || b
}
