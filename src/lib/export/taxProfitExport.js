import { jsPDF } from 'jspdf'
import { exportRowsToCsv, buildRangeExportFileName } from '@/lib/export/csvExport'
import { formatAmount, normalizeCurrency } from '@/lib/currency'
import { formatDateTimeInline } from '@/lib/formatDateTime'
import { finalPriceFromSelling } from '@/lib/products/pricing'
import { FINAL_PRICE_FORMULA } from '@/lib/products/pricingFormulaCopy'
import { displayItemCode } from '@/lib/formatDisplayId'

function categoryLabel(row = {}) {
  const cat = row.category || 'Uncategorized'
  if (!row.subcategory) return cat
  // Stacked: category then subcategory (CSV / PDF cell)
  return `${cat}\n${row.subcategory}`
}

function productLabel(row = {}) {
  if (row.variantLabel) return `${row.name} (${row.variantLabel})`
  return row.name || '—'
}

function buildRows(items = []) {
  return items.map((p) => {
    const sellingPrice = Number(p.sellingPrice ?? 0)
    const discountPercent = Number(p.discountPercent ?? 0)
    const taxPct = Number(p.taxPct ?? 0)
    const baseCost = Number(p.baseCost ?? 0)
    const finalPrice =
      p.finalPrice ?? finalPriceFromSelling(sellingPrice, discountPercent, taxPct)
    const profitAmount = p.profitAmount ?? Math.round((finalPrice - baseCost) * 100) / 100
    const profitPercent =
      p.profitPercent ??
      (baseCost > 0 ? Math.round((profitAmount / baseCost) * 10000) / 100 : 0)
    return {
      sku: displayItemCode(p),
      product: productLabel(p),
      barcode: p.barcode || '',
      category: categoryLabel(p),
      purchaseCost: formatAmount(baseCost),
      sellingPrice: formatAmount(sellingPrice),
      tax: `${formatAmount(p.taxAmount ?? 0)} (${taxPct}%)`,
      finalPrice: formatAmount(finalPrice),
      profit: `${formatAmount(profitAmount)} (${profitPercent}%)`,
      unitsSold: String(p.unitsSold ?? 0),
      totalRevenue: formatAmount(p.totalRevenue ?? 0),
      totalTax: formatAmount(p.totalTax ?? 0),
      totalProfit: formatAmount(p.totalProfit ?? 0),
    }
  })
}

// CSV export for Tax & Profit catalog table (TC-054)
// CSV export for Tax & Profit catalog table (TC-054)
export async function exportTaxProfitCsv({ items = [], currency = 'PKR', from, to } = {}) {
  const code = normalizeCurrency(currency)
  const rows = buildRows(items)
  if (!rows.length) throw new Error('No rows to export')

  const headers = [
    'SKU ID',
    'Product',
    'Barcode',
    'Category',
    `Purchase Price (${code})`,
    `Selling Price (${code})`,
    'Tax % · Tax Amount',
    `Final Price incl. Tax (${code})`,
    'Profit % · Profit Amount',
    'Total Units Sold',
    `Net Revenue (${code})`,
    `Net Transaction Tax (${code})`,
    `Total Profit (${code})`,
  ]

  await exportRowsToCsv({
    filename: buildRangeExportFileName({
      module: 'Tax & Profit',
      type: `Catalog ${code}`,
      from,
      to,
    }),
    exactFileName: true,
    headers,
    rows: rows.map((r) => [
      r.sku,
      r.product,
      r.barcode,
      r.category,
      r.purchaseCost,
      r.sellingPrice,
      r.tax,
      r.finalPrice,
      r.profit,
      r.unitsSold,
      r.totalRevenue,
      r.totalTax,
      r.totalProfit,
    ]),
  })
}

// PDF export for Tax & Profit catalog table (TC-054)
export function exportTaxProfitPdf({ items = [], currency = 'PKR', from, to } = {}) {
  const code = normalizeCurrency(currency)
  const rows = buildRows(items)
  if (!rows.length) throw new Error('No rows to export')

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  const margin = 10
  const pageW = doc.internal.pageSize.getWidth()
  let y = 14

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('Catalog Pricing & Profit Margins', margin, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(`Currency: ${code}  ·  Generated: ${formatDateTimeInline(new Date())}`, margin, y)
  y += 4
  doc.text(FINAL_PRICE_FORMULA, margin, y)
  y += 6

  const cols = [
    { label: 'SKU', w: 22 },
    { label: 'Product', w: 28 },
    { label: 'Barcode', w: 22 },
    { label: 'Category', w: 22 },
    { label: 'Purchase', w: 18 },
    { label: 'Selling', w: 18 },
    { label: 'Catalog Tax', w: 24 },
    { label: 'Final (incl. Tax)', w: 22 },
    { label: 'Profit', w: 26 },
    { label: 'Units Sold', w: 16 },
    { label: 'Net Revenue', w: 22 },
    { label: 'Net Tax', w: 15 },
    { label: 'Total Profit', w: 22 },
  ]
  const startX = margin
  const rowH = 6

  function drawHeader() {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    let x = startX
    for (const col of cols) {
      doc.text(col.label, x, y)
      x += col.w
    }
    y += 3
    doc.setDrawColor(180)
    doc.line(margin, y, pageW - margin, y)
    y += 4
    doc.setFont('helvetica', 'normal')
  }

  drawHeader()

  for (const r of rows) {
    if (y > doc.internal.pageSize.getHeight() - 14) {
      doc.addPage()
      y = 14
      drawHeader()
    }
    const cells = [
      r.sku,
      r.product,
      r.barcode,
      r.category,
      r.purchaseCost,
      r.sellingPrice,
      r.tax,
      r.finalPrice,
      r.profit,
      r.unitsSold,
      r.totalRevenue,
      r.totalTax,
      r.totalProfit,
    ]
    let x = startX
    doc.setFontSize(7)
    let maxLines = 1
    for (let i = 0; i < cols.length; i += 1) {
      const text = String(cells[i] ?? '')
      const lines = text.split('\n').map((line) => (line.length > 22 ? `${line.slice(0, 21)}…` : line))
      maxLines = Math.max(maxLines, lines.length)
      lines.forEach((line, lineIndex) => {
        doc.text(line, x, y + lineIndex * 3.2)
      })
      x += cols[i].w
    }
    y += Math.max(rowH, maxLines * 3.2 + 1.5)
  }

    doc.save(
    `${buildRangeExportFileName({
      module: 'Tax & Profit',
      type: `Catalog ${code}`,
      from,
      to,
    })}.pdf`
  )
}
