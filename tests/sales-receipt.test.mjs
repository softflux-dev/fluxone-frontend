import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import ExcelJS from 'exceljs'
import { createServer } from 'vite'
import { invoiceDocuments, receiptDocument, receiptPaymentRows } from '../src/lib/salesReceipt.js'

const exchange = {
  id: '9df5372b-2ef6-45ab-997c-b37062eca9c4',
  invoiceId: 'EXC00001',
  originalInvoiceId: 'ROOT0001',
  saleNumber: 'PLT-SAL-00001',
  documentKind: 'exchange',
  status: 'completed',
  soldAt: '2026-02-13T12:00:00Z',
  currency: 'USD',
  finalAmount: 25,
  taxAmount: 2.5,
  netSales: 5,
  netTax: 0.5,
  paidAmount: 10,
  netTender: 5,
  invoiceDetails: { exchangedCredit: 20, replacementTotal: 25, netDue: 5, changeDue: 5 },
  items: [{ name: 'Replacement', quantity: 1, lineTotal: 25 }, { name: 'Given back', quantity: 1, isReturned: true, lineTotal: 20 }],
}

async function createFrontendServer(t) {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const vite = await createServer({
    configFile: false,
    root,
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    server: { middlewareMode: true, ws: false, watch: null },
    logLevel: 'silent',
  })
  t.after(() => vite.close())
  return vite
}

test('invoice chooser references retain the sales API order for single and multiple invoices', () => {
  const newestFirst = [
    { invoiceId: 'NEWEST01', documentKind: 'exchange' },
    { invoiceId: 'OLDER001', documentKind: 'return' },
    { invoiceId: 'ROOT0001', documentKind: 'sale' },
  ]
  assert.deepEqual(invoiceDocuments({ documentRefs: newestFirst }), newestFirst)
  assert.deepEqual(invoiceDocuments({ documentRefs: [newestFirst[2]] }), [newestFirst[2]])
  assert.deepEqual(invoiceDocuments({ documentRefs: [{ id: 'legacy-sale', invoiceId: null }] }), [])
  assert.deepEqual(invoiceDocuments({}), [])
})

test('receipts select the exact invoice barcode and show the adjustment settlement', () => {
  assert.equal(receiptDocument(exchange).barcode, 'EXC00001')
  assert.equal(receiptDocument({ ...exchange, invoiceId: null, legacySaleNumber: 'OLD-123' }).barcode, 'OLD-123')
  assert.deepEqual(receiptPaymentRows(exchange), [['Exchange credit', 20], ['Net due', 5], ['Tendered', 10], ['Change', 5]])
  assert.deepEqual(receiptPaymentRows({
    ...exchange, paidAmount: 0, finalAmount: 12, invoiceDetails: { exchangedCredit: 20, netDue: -8, changeDue: 8 },
  }), [['Exchange credit', 20], ['Net due', -8], ['Refund paid', 8]])
  assert.deepEqual(receiptPaymentRows({
    ...exchange, documentKind: 'return', refundAmount: 20,
  }), [['Refund paid', 20]])
})

test('PDF and Excel retain document identity, settlement and unique filenames', async (t) => {
  const vite = await createFrontendServer(t)
  const { buildSalesReceiptPdf } = await vite.ssrLoadModule('/src/lib/export/pdfDownload.js')
  const { exportSaleToExcel } = await vite.ssrLoadModule('/src/lib/export/invoiceExport.js')
  const { invoiceAmounts } = await vite.ssrLoadModule('/src/components/feature/branch/sales/salesTableUtils.js')
  assert.equal(invoiceAmounts({
    ...exchange, finalAmount: 0, taxAmount: 0, invoiceDetails: { replacementTotal: 0 },
  }).final, 0)
  const { doc, filename } = await buildSalesReceiptPdf(exchange)
  assert.equal(filename, 'receipt-PLT-SAL-00001-EXC00001.pdf')
  const pdf = doc.output()
  for (const value of ['PLT-SAL-00001', 'EXC00001', 'ROOT0001', 'Exchange Receipt', 'Exchange credit', 'Net due', 'Tax reversed']) {
    assert.ok(pdf.includes(value), value)
  }
  const original = globalThis.document
  const oldCreate = URL.createObjectURL
  const oldRevoke = URL.revokeObjectURL
  t.after(() => {
    if (original === undefined) delete globalThis.document
    else globalThis.document = original
    URL.createObjectURL = oldCreate
    URL.revokeObjectURL = oldRevoke
  })
  const anchor = { click() {} }
  let downloaded
  globalThis.document = { createElement: () => anchor }
  URL.createObjectURL = (blob) => { downloaded = blob; return 'blob:invoice-test' }
  URL.revokeObjectURL = () => {}
  await exportSaleToExcel(exchange)
  assert.equal(anchor.download, 'Sale-PLT-SAL-00001-EXC00001.xlsx')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await downloaded.arrayBuffer())
  const sheet = workbook.getWorksheet('Invoice Details')
  const headers = sheet.getRow(1).values
  const firstLine = sheet.getRow(2).values
  const secondLine = sheet.getRow(3).values
  for (const [field, expected] of Object.entries({
    'Sale ID': 'PLT-SAL-00001',
    'Invoice ID': 'EXC00001',
    'Original Invoice ID': 'ROOT0001',
    'Document Kind': 'Exchange',
    'Exchange Credit': 20,
    'Net Tax': 0.5,
    'Net Tender': 5,
  })) assert.equal(firstLine[headers.indexOf(field)], expected)
  assert.equal(secondLine[headers.indexOf('Line Total')], -20)
})

test('short receipt stays full size and a long receipt fits one page', async (t) => {
  const vite = await createFrontendServer(t)
  const { buildSalesReceiptPdf } = await vite.ssrLoadModule('/src/lib/export/pdfDownload.js')
  const originalDocument = globalThis.document
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII='
  globalThis.document = {
    createElement: () => {
      const context = {
        save() {},
        restore() {},
        translate() {},
        clearRect() {},
        fillRect() {},
        fillText() {},
        measureText: (text) => ({ width: String(text).length * 6 }),
      }
      return {
        width: 0,
        height: 0,
        getContext: () => context,
        toDataURL: () => png,
      }
    },
  }
  t.after(() => {
    if (originalDocument === undefined) delete globalThis.document
    else globalThis.document = originalDocument
  })
  const shortSale = {
    saleNumber: 'SHORT-SALE',
    soldAt: '2026-02-13T12:00:00Z',
    status: 'completed',
    subtotal: 30,
    finalAmount: 30,
    paidAmount: 30,
    items: [
      { name: 'Tea', quantity: 1, unitPrice: 10, lineTotal: 10 },
      { name: 'Coffee', quantity: 2, unitPrice: 10, lineTotal: 20 },
    ],
  }
  const shortReceipt = await buildSalesReceiptPdf(shortSale)
  assert.equal(shortReceipt.scale, 1)
  assert.equal(shortReceipt.doc.getNumberOfPages(), 1)
  const shortPdf = shortReceipt.doc.output()
  assert.ok(shortPdf.includes('THANK YOU!'))
  assert.ok(shortPdf.includes('Receipt No: SHORT-SALE'))

  const longSale = {
    saleNumber: 'LONG-SALE',
    soldAt: '2026-02-13T12:00:00Z',
    status: 'completed',
    subtotal: 480,
    finalAmount: 480,
    paidAmount: 480,
    items: Array.from({ length: 30 }, (_, index) => ({
      name: `Long invoice item ${String(index + 1).padStart(2, '0')} with a wrapped description`,
      variantLabel: 'Large variant',
      quantity: 1,
      unitPrice: 16,
      lineTotal: 16,
    })),
  }
  const policies = [
    { name: 'Returns', detail: 'Items may be returned according to the store policy. '.repeat(5) },
    { name: 'Warranty', detail: 'Keep the original receipt for warranty support. '.repeat(5) },
  ]
  const longReceipt = await buildSalesReceiptPdf(longSale, { name: 'FluxOne Test' }, policies)
  const pdf = longReceipt.doc.output()
  assert.ok(longReceipt.scale < 1)
  assert.equal(longReceipt.doc.getNumberOfPages(), 1)
  for (const value of ['FluxOne Test', 'Long invoice item 30', 'Total', 'Returns', 'Warranty', 'Payment Status', 'THANK YOU!', 'Receipt No: LONG-SALE', '/Subtype /Image']) {
    assert.ok(pdf.includes(value), value)
  }
})
