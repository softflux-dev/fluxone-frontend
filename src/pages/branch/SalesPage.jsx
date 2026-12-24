import { useEffect, useMemo, useRef, useState } from 'react'
import { sortEmployees } from '@/lib/employeeDisplay'
import { toast } from 'react-toastify'
import { PageHeader } from '@/components/shared/PageHeader'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { ProductCatalogFilters } from '@/components/shared/ProductCatalogFilters'
import { SalesTable } from '@/components/feature/branch/sales/SalesTable'
import { SalesInvoiceModal } from '@/components/feature/branch/sales/SalesInvoiceModal'
import { useDebouncedValue } from '@/hooks/shared/useDebouncedValue'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { useAuth } from '@/context/AuthContext'
import { useBranchSales } from '@/hooks/branch/useBranchSales'
import { downloadSalesReceiptPdf } from '@/lib/export/pdfDownload'
import { exportSaleToExcel } from '@/lib/export/invoiceExport'
import { ROLES } from '@/lib/constants'
import { toastError } from '@/lib/toast'
import { invoiceDocuments, saleDocumentReference } from '@/lib/salesReceipt'

export function SalesPage({
  showEmployeeColumns = false,
  showBranchSaleDetails = false,
  title = 'Sales Management',
  description = 'Transactions and invoice print. Online customer management is Phase 2.',
} = {}) {
  const { user } = useAuth()
  const { sales, categories, loading, fetchSales, fetchCategories } = useBranchSales()
  const [employeeSort, setEmployeeSort] = useState(null)
  const sortedSales = useMemo(
    () => showEmployeeColumns ? sortEmployees(sales, employeeSort, (sale) => sale.employee) : sales,
    [sales, employeeSort, showEmployeeColumns],
  )
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    pageCount,
    total,
    slice: pagedSales,
  } = useClientPagination(sortedSales)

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
  const [invoiceFamily, setInvoiceFamily] = useState(null)
  const detailRequest = useRef(0)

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
    setPage,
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

  const handleView = async (sale) => {
    const documents = invoiceDocuments(sale)
    if (documents.length) {
      ++detailRequest.current
      setInvoiceTarget(null)
      setInvoiceFamily({ sale, documents })
      return
    }

    const requested = ++detailRequest.current
    setInvoiceFamily(null)
    setInvoiceTarget(null)
    try {
      const reference = sale.matchedInvoiceId || saleDocumentReference(sale)
      const result = await apiClient.get(endpoints.branch.sales.detail(reference))
      if (requested !== detailRequest.current) return
      if (!result.success) throw new Error(result.error || 'Failed to load invoice')
      setInvoiceTarget(result.data.document)
    } catch (err) {
      if (requested === detailRequest.current) toastError(err.message || 'Failed to load invoice')
    }
  }

  const handleSelectDocument = async (document) => {
    const requested = ++detailRequest.current
    try {
      const reference = document.invoiceId || document.id
      const result = await apiClient.get(endpoints.branch.sales.detail(reference))
      if (requested !== detailRequest.current) return
      if (!result.success) throw new Error(result.error || 'Failed to load invoice')
      setInvoiceTarget(result.data.document)
    } catch (err) {
      if (requested === detailRequest.current) toastError(err.message || 'Failed to load invoice')
    }
  }

  const [companyData, setCompanyData] = useState(null)
  const [policies, setPolicies] = useState([])
  const canLoadCompanySettings = user?.role === ROLES.B2B_ADMIN

  useEffect(() => {
    if (!canLoadCompanySettings) return
    void (async () => {
      try {
        const [companyRes, policyRes] = await Promise.allSettled([
          apiClient.get(endpoints.admin.company.get),
          apiClient.get(endpoints.admin.policies.list),
        ])
        if (companyRes.status === 'fulfilled' && companyRes.value.success) {
          setCompanyData(companyRes.value.data)
        }
        if (policyRes.status === 'fulfilled' && policyRes.value.success) {
          setPolicies(Array.isArray(policyRes.value.data?.items) ? policyRes.value.data.items : [])
        }
      } catch {
        // Graceful: company branding falls back to user context, policies omitted
      }
    })()
  }, [canLoadCompanySettings])

  // One company object for both the preview modal and the PDF
  const company = {
    name: companyData?.name || user?.tenantName || 'Company',
    logoUrl: companyData?.logoUrl || user?.logoUrl || null,
    contactPhone: companyData?.contactNumbers || user?.contactPhone || null,
    policies,
  }

  const handlePrintPdf = async () => {
    if (!invoiceTarget) return
    try {
      await downloadSalesReceiptPdf(invoiceTarget, company, policies)
    } catch (err) {
      console.error('Receipt PDF generation failed:', err)
      toast.error('Failed to generate receipt PDF')
    }
  }

  return (
    <div className="space-y-6 pb-8">
      {/* print:hidden — the fixed invoice dialog repeats on every printed page of the list behind it */}
      <div className="space-y-6 print:hidden">
        <MotionHeader>
          <PageHeader
            eyebrow="Transactions"
            title={title}
            description={description}
          />
        </MotionHeader>

        <MotionReveal delay={0.04}>
          <ProductCatalogFilters
            searchId="sales-search"
            searchValue={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder={showEmployeeColumns
              ? 'Search Invoice ID, Sale ID, or employee'
              : 'Search Invoice ID, Sale ID'}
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
            showEmployeeColumns={showEmployeeColumns}
            showBranchSaleDetails={showBranchSaleDetails}
            sort={employeeSort}
            onSort={(sort) => { setEmployeeSort(sort); setPage(1) }}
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

      <SalesInvoiceModal
        open={Boolean(invoiceTarget || invoiceFamily)}
        sale={invoiceTarget}
        invoiceList={invoiceFamily?.documents || []}
        listTitle={invoiceFamily?.sale?.saleNumber || invoiceFamily?.sale?.display_id || ''}
        onSelectDocument={handleSelectDocument}
        onBackToList={invoiceFamily ? () => {
          ++detailRequest.current
          setInvoiceTarget(null)
        } : undefined}
        showEmployee={showEmployeeColumns}
        company={company}
        policies={policies}
        onClose={() => {
          ++detailRequest.current
          setInvoiceTarget(null)
          setInvoiceFamily(null)
        }}
        onPrint={handlePrintPdf}
      />
    </div>
  )
}

export default SalesPage
