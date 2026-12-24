export function saleDocumentReference(sale) {
  return sale?.invoiceId || sale?.id
}

export function invoiceDocuments(sale) {
  return Array.isArray(sale?.documentRefs)
    ? sale.documentRefs.filter((document) => document.invoiceId)
    : []
}

export function receiptDocument(sale) {
  const kind = sale.documentKind || (sale.status === 'refunded' ? 'return' : 'sale')
  const saleNumber = sale.display_id || sale.saleNumber || sale.legacySaleNumber || ''
  const legacyReference = sale.legacySaleNumber || (!sale.invoiceId && sale.saleNumber) || ''
  const label = { sale: 'Sale', return: 'Return', exchange: 'Exchange' }[kind] || 'Sale'
  return {
    kind,
    label,
    invoiceId: sale.invoiceId || '',
    saleNumber,
    legacyReference,
    originalInvoiceId: sale.originalInvoiceId || '',
    barcode: sale.invoiceId || legacyReference || sale.id || '',
    fileKey: sale.invoiceId ? [saleNumber, sale.invoiceId].filter(Boolean).join('-') : sale.id || saleNumber,
  }
}

export function invoiceSettlement(sale) {
  if (!sale?.invoiceId) return null
  const { kind } = receiptDocument(sale)
  const details = sale.invoiceDetails || {}
  const tendered = Number(sale.paidAmount || 0)
  const received = Number(sale.netTender || 0)
  const recordedChange = Number(details.changeDue ?? sale.returnAmount ?? 0)
  const method = details.paymentMethod

  if (kind === 'return') {
    return { method, tendered: 0, credit: 0, cashBack: Number(sale.refundAmount ?? sale.returnAmount), change: 0, received }
  }
  if (kind === 'exchange') {
    const credit = Number(sale.exchangeCredit ?? details.exchangedCredit ?? 0)
    const replacement = Number(details.replacementTotal ?? sale.finalAmount)
    const netDue = Number(details.netDue ?? replacement - credit)
    return { method, tendered, credit, replacement, netDue, cashBack: Math.max(-netDue, 0), change: netDue > 0 ? recordedChange : 0, received }
  }
  return { method, tendered, credit: 0, cashBack: 0, change: recordedChange, received }
}

export function receiptPaymentRows(sale) {
  const settlement = invoiceSettlement(sale)
  if (!settlement) return [['Paid', Number(sale.paidAmount ?? sale.finalAmount ?? 0)]]
  const { kind } = receiptDocument(sale)
  if (kind === 'return') return [['Refund paid', settlement.cashBack]]
  const rows = kind === 'exchange'
    ? [['Exchange credit', settlement.credit], ['Net due', settlement.netDue]]
    : []
  if (settlement.cashBack > 0) rows.push(['Refund paid', settlement.cashBack])
  else {
    if (settlement.tendered > 0 || kind === 'sale') rows.push(['Tendered', settlement.tendered])
    if (settlement.change > 0) rows.push(['Change', settlement.change])
  }
  return rows
}

export function receiptLineTotal(sale, line) {
  const amount = Number(line.lineTotal ?? line.line_total ?? 0)
  return sale.invoiceId && line.isReturned ? -amount : amount
}
