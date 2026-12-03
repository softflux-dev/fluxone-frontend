import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/shared/PageHeader'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { ProductCatalogFilters } from '@/components/shared/ProductCatalogFilters'
import { SalesTable } from '@/components/feature/branch/sales/SalesTable'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogCancelButton,
} from '@/components/ui/dialog'
import { useDebouncedValue } from '@/hooks/shared/useDebouncedValue'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { formatDateTime } from '@/lib/formatDateTime'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { useAuth } from '@/context/AuthContext'
import { formatMoneyExact } from '@/lib/currency'
import { invoiceAmounts, splitReturnAndChange } from '@/components/feature/branch/sales/salesTableUtils'
import { useBranchSales } from '@/hooks/branch/useBranchSales'

export function SalesPage() {
  const { format, currency: tenantCurrency } = useCurrency()
  const { user } = useAuth()
  const { sales, categories, loading, fetchSales, fetchCategories } = useBranchSales()
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    pageCount,
    total,
    slice: pagedSales,
  } = useClientPagination(sales)

  // Filters — search debounced; catalog cascade is instant
  const [searchQuery, setSearchQuery] = useState('')
  const debouncedQ = useDebouncedValue(searchQuery, 300)
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterSubcategory, setFilterSubcategory] = useState('')
  const [filterProduct, setFilterProduct] = useState('')
  const [filterVariantType, setFilterVariantType] = useState('')
  const [filterVariantValue, setFilterVariantValue] = useState('')
  const [invoiceTarget, setInvoiceTarget] = useState(null)

  useEffect(() => {
    const params = {}
    if (debouncedQ.trim()) params.q = debouncedQ.trim()
    if (filterFrom) params.from = filterFrom
    if (filterTo) params.to = filterTo
    if (filterCategory) params.categoryId = filterCategory
    if (filterSubcategory) params.subcategoryId = filterSubcategory
    if (filterProduct) params.productId = filterProduct
    if (filterVariantType) params.variantTypeId = filterVariantType
    if (filterVariantValue) params.variantValueId = filterVariantValue
    void fetchSales(params, { filterVariantType, filterVariantValue })
  }, [
    fetchSales,
    debouncedQ,
    filterFrom,
    filterTo,
    filterCategory,
    filterSubcategory,
    filterProduct,
    filterVariantType,
    filterVariantValue,
  ])

  useEffect(() => {
    void fetchCategories()
  }, [fetchCategories])

  useEffect(() => {
    setPage(1)
  }, [
    debouncedQ,
    filterFrom,
    filterTo,
    filterCategory,
    filterSubcategory,
    filterProduct,
    filterVariantType,
    filterVariantValue,
  ])

  const handleCatalogChange = (patch = {}) => {
    if ('categoryId' in patch) setFilterCategory(patch.categoryId || '')
    if ('subcategoryId' in patch) setFilterSubcategory(patch.subcategoryId || '')
    if ('productId' in patch) setFilterProduct(patch.productId || '')
    if ('variantTypeId' in patch) setFilterVariantType(patch.variantTypeId || '')
    if ('variantValueId' in patch) setFilterVariantValue(patch.variantValueId || '')
    if ('from' in patch) setFilterFrom(patch.from || '')
    if ('to' in patch) setFilterTo(patch.to || '')
  }

  const handleClearFilters = () => {
    setSearchQuery('')
    setFilterFrom('')
    setFilterTo('')
    setFilterCategory('')
    setFilterSubcategory('')
    setFilterProduct('')
    setFilterVariantType('')
    setFilterVariantValue('')
  }

  const handleView = (sale) => {
    setInvoiceTarget(sale)
  }

  const handlePrint = () => {
    setTimeout(() => {
      window.print()
    }, 300)
  }

  const money = (val, cur) => format(val, cur || tenantCurrency)
  // invoice breakdown keeps cents so Subtotal + Tax + Rounding visibly adds up to the total
  const moneyExact = (val, cur) => formatMoneyExact(val, cur || tenantCurrency)
  const amounts = invoiceTarget ? invoiceAmounts(invoiceTarget) : null
  const refundInfo = invoiceTarget ? splitReturnAndChange(invoiceTarget) : null

  return (
    <div className="space-y-6 pb-8">
      {/* print:hidden — the fixed invoice dialog repeats on every printed page of the list behind it */}
      <div className="space-y-6 print:hidden">
      <MotionHeader>
        <PageHeader
          eyebrow="Transactions"
          title="Sales Management"
          description="Transactions and invoice print. Online customer management is Phase 2."
        />
      </MotionHeader>

      <MotionReveal delay={0.04}>
        <ProductCatalogFilters
          searchId="sales-search"
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search sale ID (SAL-INV-… or INV-…)"
          showDates
          from={filterFrom}
          to={filterTo}
          categories={categories}
          categoryId={filterCategory}
          subcategoryId={filterSubcategory}
          productId={filterProduct}
          variantTypeId={filterVariantType}
          variantValueId={filterVariantValue}
          onChange={handleCatalogChange}
          onClear={handleClearFilters}
        />
      </MotionReveal>

      <MotionReveal delay={0.06}>
        <SalesTable
          items={pagedSales}
          loading={loading}
          page={page}
          pageCount={pageCount}
          total={total}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          onView={handleView}
          filterFrom={filterFrom}
          filterTo={filterTo}
        />
      </MotionReveal>
      </div>

      <Dialog
        open={Boolean(invoiceTarget)}
        onOpenChange={(open) => {
          if (!open) setInvoiceTarget(null)
        }}
      >
        <DialogContent className="max-w-sm rounded-none border border-slate-300 bg-white p-6 font-mono text-xs shadow-none print:border-none print:p-0 print:shadow-none">
          {invoiceTarget && (
            <>
              <div className="space-y-4">
              <div className="border-b border-dashed border-slate-400 pb-3 text-center">
                {user?.tenantLogoUrl ? (
                  <img
                    src={user.tenantLogoUrl}
                    alt=""
                    className="mx-auto mb-2 max-h-14 max-w-[10rem] object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                  />
                ) : null}
                <div className="text-base font-bold uppercase">{user?.tenantName || 'Company'}</div>
                <div>{user?.branchName || 'Branch Manager Terminal'}</div>
                <div className="text-[10px] text-slate-400">
                  Date: {formatDateTime(invoiceTarget.soldAt)}
                </div>
                <div>Invoice: {invoiceTarget.saleNumber}</div>
              </div>
              <div className="space-y-2 border-b border-dashed border-slate-400 pb-3">
                <div className="flex justify-between font-bold">
                  <span>Item Name</span>
                  <span>Total</span>
                </div>
                {(invoiceTarget.items || []).map((i) => (
                  <div key={i.id} className="flex justify-between text-slate-600">
                    <span>
                      {i.name} (x{parseInt(i.quantity)})
                    </span>
                    <span>{money(i.lineTotal, invoiceTarget.currency)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{moneyExact(amounts.subtotal, invoiceTarget.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax Amount</span>
                  <span>{moneyExact(amounts.tax, invoiceTarget.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>- {moneyExact(amounts.discount, invoiceTarget.currency)}</span>
                </div>
                {Math.abs(amounts.rounding) >= 0.005 && Math.abs(amounts.rounding) < 1 ? (
                  <div className="flex justify-between">
                    <span>Rounding</span>
                    <span>{moneyExact(amounts.rounding, invoiceTarget.currency)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-dashed border-slate-400 pt-2 text-sm font-bold">
                  <span>FINAL TOTAL</span>
                  <span>{money(amounts.final, invoiceTarget.currency)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Paid amount</span>
                  <span>{money(invoiceTarget.paidAmount, invoiceTarget.currency)}</span>
                </div>
                {refundInfo.refunded ? (
                  <div className="flex justify-between font-semibold text-rose-700">
                    <span>Refunded</span>
                    <span>{money(refundInfo.returnAmount > 0 ? refundInfo.returnAmount : amounts.final, invoiceTarget.currency)}</span>
                  </div>
                ) : refundInfo.changeAmount > 0 ? (
                  <div className="flex justify-between text-slate-500">
                    <span>Change</span>
                    <span>{money(refundInfo.changeAmount, invoiceTarget.currency)}</span>
                  </div>
                ) : null}
              </div>
              <div className="border-t border-dashed border-slate-400 pt-3 text-center text-[10px]">
                Thank you for your business!
              </div>
              </div>
              <DialogFooter className="pt-4 flex justify-between items-center">
                <DialogCancelButton>Close</DialogCancelButton>
                <Button
                  type="button"
                  variant="brand"
                  onClick={handlePrint}
                >
                  Print Invoice
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default SalesPage
