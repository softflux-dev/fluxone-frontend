import { jsPDF } from 'jspdf'
import { DEFAULT_CURRENCY, formatMoney, normalizeCurrency } from '@/lib/currency'
import { formatClockTime, formatDateTimeInline, formatDateTimeParts } from '@/lib/formatDateTime'
import { displayItemCode, getDisplayId } from '@/lib/formatDisplayId'
import { imageUrlToPngDataUrl } from '@/lib/export/pdfImage'
import { invoiceAmounts, invoiceStatus } from '@/components/feature/branch/sales/salesTableUtils'
import { receiptDocument, receiptLineTotal, receiptPaymentRows } from '@/lib/salesReceipt'
import JsBarcode from 'jsbarcode'

function safeFilename(value, fallback = 'download') {
  const base = String(value || fallback)
    // eslint-disable-next-line no-control-regex -- control characters are invalid in filenames.
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 80)
  return base || fallback
}

// Peak window API is 24h ("10:00–11:00") → PDF shows 12h AM/PM
function formatPeakWindowPdf(peakHour) {
  if (!peakHour || peakHour === '—') return '—'
  const parts = String(peakHour).split(/[–-]/).map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return formatClockTime(peakHour) || peakHour
  const start = formatClockTime(parts[0]) || parts[0]
  const end = formatClockTime(parts[1]) || parts[1]
  return `${start}–${end}`
}

async function blobUrlToDataUrl(url) {
  const response = await fetch(url)
  const blob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Failed to read barcode image'))
    reader.readAsDataURL(blob)
  })
}

// Download product barcode as a one-page PDF (no printer required).
export async function downloadBarcodePdf({ product, pngUrl }) {
  if (!pngUrl) throw new Error('Barcode image is missing')

  const dataUrl = await blobUrlToDataUrl(pngUrl)
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [100, 60],
  })

  const name = product?.name || 'Product'
  const code = displayItemCode(product || {})
  const barcode = product?.barcode || ''

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(name.slice(0, 48), 50, 10, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text([code, barcode].filter(Boolean).join('  ·  '), 50, 16, { align: 'center' })

  // Fit barcode into the label while preserving aspect ratio and quiet zone
  const maxW = 70
  const maxH = 32
  const props = doc.getImageProperties(dataUrl)
  const ratio = props.width / Math.max(props.height, 1)
  let imgW = maxW
  let imgH = imgW / ratio
  if (imgH > maxH) {
    imgH = maxH
    imgW = imgH * ratio
  }
  const imgX = (100 - imgW) / 2
  const imgY = 20 + (maxH - imgH) / 2
  doc.addImage(dataUrl, 'PNG', imgX, imgY, imgW, imgH)

  const filename = `${safeFilename(barcode || code || name, 'barcode')}.pdf`
  doc.save(filename)
  return { filename }
}

// Legacy single-dump PO PDF — prefer TL §10 per-supplier invoices via purchaseOrderInvoiceExport.
// Kept as fallback when no formal invoices exist yet (e.g. pre-migration approved orders).
export function downloadPurchaseOrderPdf(order) {
  if (!order) throw new Error('Order is missing')

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const margin = 14
  let y = 18

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(`Purchase Order ${getDisplayId(order) || order.orderNumber || ''}`, margin, y)
  y += 10

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  const meta = [
    `Company: ${order.companyName || '—'}`,
    `Representative: ${order.representativeName || '—'} (${order.representativePhone || '—'})`,
    `Status: ${order.status || '—'}`,
  ]
  if (order.explanation) meta.push(`Explanation: ${order.explanation}`)

  for (const line of meta) {
    const wrapped = doc.splitTextToSize(line, 180)
    doc.text(wrapped, margin, y)
    y += wrapped.length * 5 + 2
  }

  y += 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  const cols = [
    { label: 'Item', x: margin, w: 100 },
    { label: 'Qty', x: margin + 106, w: 22 },
    { label: 'Unit cost', x: margin + 130, w: 30 },
  ]
  cols.forEach((col) => doc.text(col.label, col.x, y))
  y += 2
  doc.setDrawColor(180)
  doc.line(margin, y, 196, y)
  y += 6

  doc.setFont('helvetica', 'normal')
  // Prefer company blocks when present (multi-supplier orders)
  const companies = Array.isArray(order.companies) ? order.companies : []
  const flatLines =
    companies.length > 0
      ? companies.flatMap((c) =>
          (c.lines || []).map((line) => ({
            ...line,
            name: line.name || line.itemName,
            _company: c.companyName,
          })),
        )
      : Array.isArray(order.lines)
        ? order.lines
        : []

  for (const line of flatLines) {
    if (y > 275) {
      doc.addPage()
      y = 18
    }
    const itemReference = displayItemCode(line)
    const title = `${line._company ? `[${line._company}] ` : ''}${line.name || 'Item'}${itemReference ? ` (${itemReference})` : ''}`
    const titleLines = doc.splitTextToSize(title, 98)
    doc.text(titleLines, cols[0].x, y)
    doc.text(String(line.quantity ?? '—'), cols[1].x, y)
    doc.text(String(line.unitCost ?? line.lastPurchasePrice ?? '—'), cols[2].x, y)
    y += Math.max(titleLines.length * 5, 7)
  }

  const filename = `${safeFilename(order.orderNumber || 'purchase-order')}.pdf`
  doc.save(filename)
  return { filename }
}

// SaaS billing invoice receipt PDF (Subscription & Invoices): company logo on top, enabled policies under the header.
// company.policies = [{ name, detail }]
export async function downloadBillingInvoicePdf(invoice, company = {}) {
  if (!invoice) throw new Error('Invoice is missing')

  const currency = normalizeCurrency(invoice.currency || company.currency || DEFAULT_CURRENCY)
  const money = (amount) => formatMoney(amount, currency)
  const totalLabel = invoice.formattedPrice || money(invoice.price)

  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const margin = 16
  let y = 20

  const logo = await imageUrlToPngDataUrl(company.logoUrl)
  if (logo) {
    const box = { w: 40, h: 18 }
    const ratio = logo.width / logo.height
    const w = Math.min(box.w, box.h * ratio)
    const h = w / ratio
    doc.addImage(logo.dataUrl, 'PNG', margin, 14, w, h)
    y = 14 + h + 6
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(company.name || 'FluxOne Enterprise Solutions', margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100)
  if (company.supportEmail) doc.text(String(company.supportEmail), margin, y)
  y += 5
  if (company.registrationTaxId) {
    doc.text(`Tax ID: ${company.registrationTaxId}`, margin, y)
    y += 5
  }
  doc.setTextColor(0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(`Invoice ${invoice.trackingId || ''}`, 196 - margin, 20, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(String(invoice.dateTime || ''), 196 - margin, 26, { align: 'right' })
  doc.text(`Status: ${invoice.status || '—'}`, 196 - margin, 32, { align: 'right' })

  y = Math.max(y, 40)
  doc.setDrawColor(200)
  doc.line(margin, y, 196 - margin, y)
  y += 8

  const policies = Array.isArray(company.policies) ? company.policies : []
  if (policies.length) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text('Terms & Policies', margin, y)
    y += 5
    for (const policy of policies) {
      const body = doc.splitTextToSize(String(policy.detail || ''), 196 - margin * 2)
      y = ensurePageSpace(doc, y, 6 + body.length * 4, 20)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.text(String(policy.name || ''), margin, y)
      y += 4
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(80)
      doc.text(body, margin, y)
      doc.setTextColor(0)
      y += body.length * 4 + 2
    }
    y += 2
    doc.setDrawColor(200)
    doc.line(margin, y, 196 - margin, y)
    y += 8
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('Plan / Source', margin, y)
  doc.setFont('helvetica', 'normal')
  y += 5
  doc.text(String(invoice.source || '—'), margin, y)
  y += 7
  if (invoice.billingCycle) {
    doc.text(`Billing cycle: ${invoice.billingCycle}`, margin, y)
    y += 5
  }
  if (invoice.paymentMethod) {
    doc.text(`Payment: ${invoice.paymentMethod}`, margin, y)
    y += 5
  }

  y += 4
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('Description', margin, y)
  doc.text('Amount', 196 - margin, y, { align: 'right' })
  y += 2
  doc.line(margin, y, 196 - margin, y)
  y += 6

  doc.setFont('helvetica', 'normal')
  const items = Array.isArray(invoice.items) ? invoice.items : []
  if (items.length === 0) {
    doc.text(String(invoice.source || 'Subscription charge'), margin, y)
    doc.text(String(totalLabel), 196 - margin, y, { align: 'right' })
    y += 7
  } else {
    for (const item of items) {
      if (y > 270) {
        doc.addPage()
        y = 20
      }
      const desc = doc.splitTextToSize(String(item.description || 'Line item'), 130)
      doc.text(desc, margin, y)
      doc.text(money(item.amount), 196 - margin, y, { align: 'right' })
      y += Math.max(desc.length * 5, 7)
    }
  }

  y += 2
  doc.setDrawColor(30)
  doc.line(margin, y, 196 - margin, y)
  y += 8
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('Total', margin, y)
  doc.text(String(totalLabel), 196 - margin, y, { align: 'right' })

  const filename = `${safeFilename(invoice.trackingId || 'invoice')}.pdf`
  doc.save(filename)
  return { filename }
}

function ensurePageSpace(doc, y, needed = 20, margin = 14) {
  if (y + needed <= 285) return y
  doc.addPage()
  return margin
}

function drawBwSectionTitle(doc, title, y, margin = 14) {
  y = ensurePageSpace(doc, y, 12, margin)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(0, 0, 0)
  doc.text(title, margin, y)
  y += 2
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.3)
  doc.line(margin, y, 196 - margin, y)
  doc.setLineWidth(0.2)
  return y + 6
}

function drawBwRow(doc, cells, y, margin = 14, { bold = false } = {}) {
  y = ensurePageSpace(doc, y, 8, margin)
  doc.setFont('helvetica', bold ? 'bold' : 'normal')
  doc.setFontSize(9)
  doc.setTextColor(0, 0, 0)
  const colW = (196 - margin * 2) / Math.max(cells.length, 1)
  cells.forEach((cell, index) => {
    const text = String(cell ?? '—')
    const clipped = doc.splitTextToSize(text, colW - 2)[0] || text
    doc.text(clipped, margin + index * colW, y)
  })
  return y + 6
}

/** Branch manager dashboard report — B&W direct download (company → branch → content). */
export function downloadBranchDashboardPdf({
  companyName = 'Company',
  branchName = 'Branch',
  managerName = 'Branch Manager',
  date,
  from,
  to,
  kpis = {},
  dailySummary = {},
  topProducts = [],
  lowProducts = [],
  staff = [],
  counters = [],
  formatCurrency: money = (v) => String(v ?? '—'),
  formatPct: pct = (v) => String(v ?? '—'),
} = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const margin = 14
  let y = 18

  const reportFrom = from || date || new Date().toISOString().slice(0, 10)
  const reportTo = to || date || reportFrom
  const rangeLabel =
    reportFrom === reportTo ? reportFrom : `${reportFrom} → ${reportTo}`
  const generatedAt = formatDateTimeInline(new Date())
  const company = String(companyName || 'Company').trim() || 'Company'
  const branch = String(branchName || 'Branch').trim() || 'Branch'

  // Header: Company → Branch → report meta (black & white only)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(0, 0, 0)
  doc.text(company, margin, y)
  y += 7

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(`Branch: ${branch}`, margin, y)
  y += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text('Branch Performance & Daily Analytics Report', margin, y)
  y += 5
  doc.text(`Branch Manager: ${managerName}`, margin, y)
  y += 5
  doc.text(`Report range: ${rangeLabel}  |  Generated: ${generatedAt}`, margin, y)
  y += 4
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.5)
  doc.line(margin, y, 196 - margin, y)
  doc.setLineWidth(0.2)
  y += 10

  y = drawBwSectionTitle(doc, 'Key performance', y, margin)
  // Key KPIs — Profit only (no Average Ticket)
  y = drawBwRow(
    doc,
    [`Net sales: ${money(kpis.totalSales)}`, `Profit: ${money(kpis.profit)}`],
    y,
    margin,
  )
  y = drawBwRow(doc, [
    `Gross sales: ${money(kpis.grossSales ?? kpis.totalSales)}`,
    `Returns: ${money(kpis.totalReturns)}`,
    `Exchange credit: ${money(kpis.exchangeCredit)}`,
  ], y, margin)
  y = drawBwRow(doc, [
    `Net tax: ${money(kpis.totalTax)}`,
    `Net tender: ${money(kpis.netTender)}`,
  ], y, margin)
  y = drawBwRow(
    doc,
    [`Sales change: ${pct(kpis.salesChangePct)}`, `Profit change: ${pct(kpis.profitChangePct)}`],
    y,
    margin,
  )
  y = drawBwRow(
    doc,
    [`Transactions: ${Number(kpis.saleCount || dailySummary.orders || 0).toLocaleString()}`],
    y,
    margin,
  )
  y += 4

  y = drawBwSectionTitle(doc, 'Daily sales throughput', y, margin)
  y = drawBwRow(
    doc,
    [
      `Revenue: ${money(dailySummary.revenue ?? kpis.totalSales)}`,
      `Items sold: ${Number(dailySummary.itemsSold || 0).toLocaleString()}`,
    ],
    y,
    margin,
  )
  y = drawBwRow(
    doc,
    [
      `Peak window: ${formatPeakWindowPdf(dailySummary.peakHour)}`,
      `Peak revenue: ${dailySummary.peakHourSales ? money(dailySummary.peakHourSales) : '—'}`,
    ],
    y,
    margin,
  )
  y += 4

  const counterList = Array.isArray(counters) ? counters : []
  if (counterList.length) {
    y = drawBwSectionTitle(doc, 'POS counters', y, margin)
    y = drawBwRow(doc, ['Counter', 'Sales', 'Orders'], y, margin, { bold: true })
    for (const c of counterList) {
      // Prefer configured code/name — never print raw UUID
      const code = String(c.code || '').trim()
      const name = String(c.name || '').trim()
      const uuidRe =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      const label =
        (code && !uuidRe.test(code) && code) ||
        (name && !uuidRe.test(name) && name) ||
        'Unassigned till'
      y = drawBwRow(
        doc,
        [label, money(c.sales), `${Number(c.orders || 0)} orders`],
        y,
        margin,
      )
    }
    y += 4
  }

  const topList = (Array.isArray(topProducts) ? topProducts : []).slice(0, 8)
  y = drawBwSectionTitle(doc, 'Top higher sales products', y, margin)
  if (!topList.length) {
    y = drawBwRow(doc, ['No sales for this date'], y, margin)
  } else {
    y = drawBwRow(doc, ['Product', 'Units', 'Sales', 'Change'], y, margin, { bold: true })
    for (const p of topList) {
      y = drawBwRow(
        doc,
        [p.name || '—', `${Number(p.units || 0)}`, money(p.sales), pct(p.changePct)],
        y,
        margin,
      )
    }
  }
  y += 4

  const lowList = (Array.isArray(lowProducts) ? lowProducts : []).slice(0, 8)
  y = drawBwSectionTitle(doc, 'Lowest volume products', y, margin)
  if (!lowList.length) {
    y = drawBwRow(doc, ['No sales for this date'], y, margin)
  } else {
    y = drawBwRow(doc, ['Product', 'Units', 'Sales', 'Change'], y, margin, { bold: true })
    for (const p of lowList) {
      y = drawBwRow(
        doc,
        [p.name || '—', `${Number(p.units || 0)}`, money(p.sales), pct(p.changePct)],
        y,
        margin,
      )
    }
  }
  y += 4

  const staffList = (Array.isArray(staff) ? staff : []).slice(0, 12)
  y = drawBwSectionTitle(doc, 'Staff score rating', y, margin)
  if (!staffList.length) {
    y = drawBwRow(doc, ['No staff assigned'], y, margin)
  } else {
    y = drawBwRow(doc, ['Staff', 'Role', 'Status', 'Score'], y, margin, { bold: true })
    for (const s of staffList) {
      y = drawBwRow(
        doc,
        [
          s.name || s.fullName || '—',
          s.role || s.designation || 'Staff',
          s.status || 'Active',
          `${Number(s.rating ?? s.points ?? 0).toFixed(2)}%`,
        ],
        y,
        margin,
      )
    }
  }

  y = ensurePageSpace(doc, y, 16, margin)
  y += 6
  doc.setDrawColor(0, 0, 0)
  doc.line(margin, y, 196 - margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(0, 0, 0)
  doc.text(
    `${company} · ${branch} · Branch Analytics Report`,
    105,
    y,
    { align: 'center' },
  )

  const filename = `${safeFilename(`${company}_${branch}_Report_${reportFrom === reportTo ? reportFrom : `${reportFrom}_to_${reportTo}`}`)}.pdf`
  doc.save(filename)
  return { filename }
}

/** Generate a Code128 barcode as a PNG data URL for the given value. */
async function generateBarcodeDataUrl(value) {
  try {
    const canvas = document.createElement('canvas')
    JsBarcode(canvas, String(value), {
      format: 'CODE128',
      width: 2,
      height: 45,
      displayValue: true,
      fontSize: 10,
      textMargin: 2,
      background: '#ffffff',
      lineColor: '#000000',
      margin: 10,
    })
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

function moneyNum(value) {
  const n = parseFloat(value)
  return Number.isFinite(n) ? n : 0
}

function scaledReceiptDocument(doc, scale, centerX, topY) {
  if (scale === 1) return doc
  const scaleX = (value) => centerX + (value - centerX) * scale
  const scaleY = (value) => topY + (value - topY) * scale

  return new Proxy(doc, {
    get(target, property) {
      if (property === 'setFontSize') {
        return (size) => target.setFontSize(size * scale)
      }
      if (property === 'splitTextToSize') {
        return (text, width, options) => target.splitTextToSize(text, width * scale, options)
      }
      if (property === 'text') {
        return (text, x, y, options) => target.text(text, scaleX(x), scaleY(y), options)
      }
      if (property === 'line') {
        return (x1, y1, x2, y2) => target.line(scaleX(x1), scaleY(y1), scaleX(x2), scaleY(y2))
      }
      if (property === 'rect') {
        return (x, y, width, height, style) => target.rect(
          scaleX(x), scaleY(y), width * scale, height * scale, style,
        )
      }
      if (property === 'roundedRect') {
        return (x, y, width, height, radiusX, radiusY, style) => target.roundedRect(
          scaleX(x), scaleY(y), width * scale, height * scale,
          radiusX * scale, radiusY * scale, style,
        )
      }
      if (property === 'addImage') {
        return (image, format, x, y, width, height) => target.addImage(
          image, format, scaleX(x), scaleY(y), width * scale, height * scale,
        )
      }
      if (property === 'setLineWidth') {
        return (width) => target.setLineWidth(width * scale)
      }
      if (property === 'setLineDashPattern') {
        return (pattern, phase) => target.setLineDashPattern(
          pattern.map((part) => part * scale), phase * scale,
        )
      }
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

// Narrow receipt layout (80 mm) matching the approved design.
async function buildSalesReceiptPdfAtScale(sale, company, policies, scale) {
  if (!sale) throw new Error('Sale is missing')
  const currency = normalizeCurrency(sale.currency || DEFAULT_CURRENCY)
  const money0 = (amount) => formatMoney(amount, currency)

  const items = Array.isArray(sale.items) ? sale.items : []
  const document = receiptDocument(sale)
  const amounts = invoiceAmounts(sale)
  const discount = moneyNum(amounts.discount)
  const subTotal = moneyNum(amounts.subtotal)
  const actualAmount = subTotal + discount
  const tax1 = moneyNum(amounts.tax)
  const tax2 = 0
  const rounding = moneyNum(amounts.rounding)
  const finalTotal = moneyNum(amounts.final)
  const paymentStatus = invoiceStatus(sale)

  const W = 80
  const H = 297
  const margin = 6
  const R = W - margin
  const cx = W / 2
  const rawDoc = new jsPDF({ unit: 'mm', format: [W, H] })
  const doc = scaledReceiptDocument(rawDoc, scale, cx, 10)
  let y = 10
  let requiredBottom = y

  const need = (h) => {
    requiredBottom = Math.max(requiredBottom, y + h)
  }
  const dashed = () => {
    need(4)
    doc.setDrawColor(150)
    doc.setLineWidth(0.2)
    doc.setLineDashPattern([1, 1], 0)
    doc.line(margin, y, R, y)
    doc.setLineDashPattern([], 0)
    y += 4
  }
  const row = (label, value, { bold = false, size = 8.5, gap = 4.6 } = {}) => {
    need(gap)
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(0)
    doc.text(String(label), margin, y)
    doc.text(String(value), R, y, { align: 'right' })
    y += gap
  }

  // ---- Logo ----
  const logo = await imageUrlToPngDataUrl(company.logoUrl || null)
  if (logo) {
    const box = { w: 26, h: 24 }
    const ratio = logo.width / logo.height
    let w = box.w
    let h = w / ratio
    if (h > box.h) {
      h = box.h
      w = h * ratio
    }
    doc.addImage(logo.dataUrl, 'PNG', cx - w / 2, y, w, h)
    y += h + 4
  }

  // ---- Header ----
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(0)
  doc.text(company.name || 'Company', cx, y, { align: 'center' })
  y += 5
  if (company.contactPhone) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(110)
    doc.text(`Tel:${company.contactPhone}`, cx, y, { align: 'center' })
    y += 6
  } else {
    y += 2
  }
  doc.setTextColor(0)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(`${document.label} Receipt`, cx, y, { align: 'center' })
  y += 4
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(110)
  doc.text('******', cx, y, { align: 'center' })
  doc.setTextColor(0)
  y += 7

  // ---- Meta ----
  const parts = formatDateTimeParts(sale.soldAt)
  row('Sale ID', document.saleNumber || '—')
  row('Invoice ID', document.invoiceId || '—')
  if (document.legacyReference) row('Legacy reference', document.legacyReference)
  if (document.originalInvoiceId) row('Original Invoice ID', document.originalInvoiceId)
  row('Date', formatDateTimeInline(sale.soldAt) || parts.date)
  row('Time', parts.time)
  row('Cashier', sale.cashierName || '—')
  y += 1
  dashed()

  // ---- Items ----
  const qtyX = R - 28
  row('Item', '', { bold: true, size: 9 })
  y -= 4.6
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('Qty', qtyX, y, { align: 'center' })
  doc.text('Amount', R, y, { align: 'right' })
  y += 4.6
  dashed()

  for (const item of items) {
    const itemName = item.name || 'Item'
    const variant = item.variant || item.variantLabel || item.variant_label || ''
    const nameLines = doc.splitTextToSize(itemName, qtyX - margin - 8)
    const h = nameLines.length * 4 + (variant ? 4 : 0) + 2
    need(h)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(0)
    doc.text(nameLines, margin, y)
    doc.text(String(Number(item.quantity || 0)), qtyX, y, { align: 'center' })
    doc.text(money0(receiptLineTotal(sale, item)), R, y, { align: 'right' })
    y += nameLines.length * 4
    if (variant) {
      doc.setFontSize(7.5)
      doc.setTextColor(110)
      doc.text(`(${variant})`, margin, y)
      doc.setTextColor(0)
      y += 4
    }
    y += 2
  }
  dashed()

  // ---- Totals ----
  row('Actual Amount', money0(actualAmount))
  row('Discount', money0(discount))
  row('Sub Total', money0(subTotal))
  row('Tax 1', money0(tax1))
  row('Tax 2', money0(tax2))
  if (sale.invoiceId && document.kind === 'exchange') row('Tax reversed', money0(tax1 - Number(sale.netTax)))
  row('Rounding', money0(rounding))
  y += 1

  // Total band
  need(10)
  doc.setFillColor(230, 230, 230)
  doc.rect(margin, y - 4.5, R - margin, 8, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(0)
  doc.text(document.kind === 'exchange' ? 'Replacement total' : document.kind === 'return' ? 'Refund total' : 'Total', margin + 2, y + 0.8)
  doc.text(money0(finalTotal), R - 2, y + 0.8, { align: 'right' })
  y += 9

  // ---- Payment ----
  row('Payment', '', { bold: true, size: 9.5, gap: 5 })
  if (sale.invoiceDetails?.paymentMethod) row('Method', sale.invoiceDetails.paymentMethod)
  for (const [label, amount] of receiptPaymentRows(sale)) row(label, money0(amount), { gap: 5 })
  dashed()

  // Payment status pill
  need(9)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text('Payment Status', margin, y + 1)
  doc.setFont('helvetica', 'bold')
  const pillW = Math.max(20, doc.getTextWidth(paymentStatus.label) + 6)
  doc.setFillColor(...paymentStatus.backgroundColor)
  doc.roundedRect(R - pillW, y - 3.2, pillW, 6.4, 3.2, 3.2, 'F')
  doc.setFontSize(8.5)
  doc.setTextColor(...paymentStatus.textColor)
  doc.text(paymentStatus.label, R - pillW / 2, y + 1, { align: 'center' })
  doc.setTextColor(0)
  y += 8
  dashed()

  // ---- Policies ----
  const activePolicies = Array.isArray(policies)
    ? policies.filter((p) => p.is_active !== false)
    : []
  if (activePolicies.length > 0) {
    need(8)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.text('POLICIES', margin, y)
    y += 5
    for (const policy of activePolicies) {
      const body = doc.splitTextToSize(String(policy.detail || ''), R - margin)
      need(5 + body.length * 3.4)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(0)
      doc.text(String(policy.name || ''), margin, y)
      y += 4
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(7.5)
      doc.setTextColor(100)
      doc.text(body, margin, y)
      doc.setTextColor(0)
      y += body.length * 3.4 + 2
    }
    y += 2
  }

  // ---- Thank you ----
  need(14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(0)
  doc.text('THANK YOU!', cx, y, { align: 'center' })
  y += 5
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(100)
  doc.text('For your purchase and trust.', cx, y, { align: 'center' })
  doc.setTextColor(0)
  y += 5

  // ---- Barcode ----
  const barcodeValue = document.barcode
  if (barcodeValue) {
    const barcodeDataUrl = await generateBarcodeDataUrl(barcodeValue)
    if (barcodeDataUrl) {
      const props = doc.getImageProperties(barcodeDataUrl)
      const ratio = props.width / props.height
      let imgW = 46
      let imgH = imgW / ratio
      if (imgH > 16) {
        imgH = 16
        imgW = imgH * ratio
      }
      need(imgH + 12)
      doc.addImage(barcodeDataUrl, 'PNG', cx - imgW / 2, y, imgW, imgH)
      y += imgH + 4
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.text(`Receipt No: ${barcodeValue}`, cx, y, { align: 'center' })
    y += 4.5
    doc.setFontSize(7.5)
    doc.setTextColor(130)
    doc.text(`Type: ${document.label}`, cx, y, {
      align: 'center',
    })
    doc.setTextColor(0)
  }

  if (scale === 1 && requiredBottom > H - 8) {
    const fitScale = (H - 8 - 10) / (requiredBottom - 10)
    return buildSalesReceiptPdfAtScale(sale, company, policies, fitScale)
  }

  const filename = `receipt-${safeFilename(document.fileKey)}.pdf`
  return { doc: rawDoc, filename, scale }
}

export async function buildSalesReceiptPdf(sale, company = {}, policies = []) {
  return buildSalesReceiptPdfAtScale(sale, company, policies, 1)
}

export async function downloadSalesReceiptPdf(sale, company, policies) {
  const { doc, filename } = await buildSalesReceiptPdf(sale, company, policies)
  doc.save(filename)
  return { filename }
}
