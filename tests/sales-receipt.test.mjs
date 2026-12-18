import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import ExcelJS from 'exceljs'
import { createServer } from 'vite'
import { receiptDocument, receiptPaymentRows } from '../src/lib/salesReceipt.js'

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
  const root = fileURLToPath(new URL('../', import.meta.url))
  const vite = await createServer({
    configFile: false,
    root,
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    server: { middlewareMode: true, ws: false, watch: null },
    logLevel: 'silent',
  })
  t.after(() => vite.close())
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
