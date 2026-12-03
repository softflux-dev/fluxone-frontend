import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, TagIcon, X } from 'lucide-react'
import {
  ProductImageCell,
  ProductTypePill,
} from '@/components/feature/products/ProductStatusToggle'
import { CatalogCascadeFilters } from '@/components/shared/CatalogCascadeFilters'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EmptyState } from '@/components/shared/EmptyState'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { PageHeader } from '@/components/shared/PageHeader'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { TruncatedText } from '@/components/shared/TruncatedText'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  TableScroll,
  TableSelectCell,
  TableSelectHead,
} from '@/components/ui/table'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { useProducts } from '@/hooks/inventory/useProducts'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { useDebouncedSearch } from '@/hooks/shared/useDebouncedSearch'
import { usePermissions } from '@/hooks/shared/usePermissions'
import { formatDateTime } from '@/lib/formatDateTime'
import { displayItemCode } from '@/lib/formatDisplayId'
import { toastError, toastSuccess } from '@/lib/toast'

const STATUS_OPTIONS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'superseded', label: 'Overridden' },
]

const INITIAL_FILTERS = {
  q: '',
  from: '',
  to: '',
  categoryId: '',
  subcategoryId: '',
  productId: '',
  variantTypeId: '',
  variantValueId: '',
  status: 'pending',
}

function productDisplayName(row) {
  return [row.name, row.variantLabel].filter(Boolean).join(' - ') || 'Product'
}

function changedByRoleLabel(row) {
  return row.changedByDesignation || row.changedByRole || row.deviceId || '—'
}

// IM reviews Local Admin (POS) price changes: product, old -> new price, units sold in the window.
export function PricingApprovalsPage() {
  const { format } = useCurrency()
  const { can } = usePermissions()
  const canResolve = can('items:write')

  const { catalog } = useProducts(undefined, { skipList: true })
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const updateFilters = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }))
  }, [])
  const { localQ, setLocalQ, onSearchChange } = useDebouncedSearch(updateFilters)

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(() => new Set())
  const [confirm, setConfirm] = useState(null) // 'approve' | 'reject'
  const [mutating, setMutating] = useState(false)

  const categories = useMemo(
    () => (catalog.parents || []).filter((row) => row.isActive !== false),
    [catalog.parents],
  )
  const subcategories = useMemo(() => {
    if (!filters.categoryId) return []
    const subs = catalog.childrenByParent?.get(filters.categoryId) || []
    return subs.filter((row) => row.isActive !== false)
  }, [catalog.childrenByParent, filters.categoryId])

  const load = useCallback(async () => {
    setLoading(true)
    const res = await apiClient.get(endpoints.pricingApprovals.list, {
      status: filters.status || 'pending',
      q: filters.q || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      categoryId: filters.categoryId || undefined,
      subcategoryId: filters.subcategoryId || undefined,
      productId: filters.productId || undefined,
      variantTypeId: filters.variantTypeId || undefined,
      variantValueId: filters.variantValueId || undefined,
    })
    if (res.success && Array.isArray(res.data?.items)) {
      setItems(res.data.items)
    } else {
      setItems([])
      toastError(res.error || 'Failed to load price approvals')
    }
    setSelected(new Set())
    setLoading(false)
  }, [filters])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const paging = useClientPagination(items)

  const isPending = filters.status === 'pending'
  const showSelection = isPending && canResolve
  const allSelected = items.length > 0 && selected.size === items.length
  const someSelected = selected.size > 0 && selected.size < items.length

  const selectedItems = useMemo(
    () => items.filter((i) => selected.has(i.id)),
    [items, selected],
  )
  const totals = useMemo(
    () => ({
      units: selectedItems.reduce((n, i) => n + Number(i.unitsSold || 0), 0),
      sales: selectedItems.reduce((n, i) => n + Number(i.salesCount || 0), 0),
    }),
    [selectedItems],
  )

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleSelectAll(checked) {
    setSelected(checked ? new Set(items.map((i) => i.id)) : new Set())
  }

  function handleResetFilters() {
    setLocalQ('')
    setFilters(INITIAL_FILTERS)
  }

  async function resolve() {
    const action = confirm
    setMutating(true)
    const res = await apiClient.post(endpoints.pricingApprovals.resolve, {
      action,
      ids: selectedItems.map((i) => i.id),
    })
    setMutating(false)
    if (!res.success) {
      toastError(res.error || 'Could not update prices')
      return
    }
    const count = res.data?.count ?? selectedItems.length
    toastSuccess(
      action === 'approve'
        ? `${count} price(s) approved`
        : `${count} price(s) rejected and reverted`,
    )
    setConfirm(null)
    load()
  }

  const selectAllCheckbox = (
    <Checkbox
      checked={allSelected}
      ref={(el) => {
        if (el) el.indeterminate = someSelected
      }}
      onChange={(e) => handleSelectAll(e.target.checked)}
      aria-label="Select all"
    />
  )

  const bulkActions = showSelection ? (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-500">
        {selected.size
          ? `${selected.size} selected · ${totals.units} unit(s) in ${totals.sales} sale(s)`
          : 'Select items to approve or reject'}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={!selected.size || mutating}
        onClick={() => setConfirm('reject')}
      >
        <X className="size-4" />
        Reject
      </Button>
      <Button
        size="sm"
        variant="brand"
        disabled={!selected.size || mutating}
        onClick={() => setConfirm('approve')}
      >
        <Check className="size-4" />
        Approve
      </Button>
    </div>
  ) : null

  return (
    <div className="space-y-6 pb-8">
      <MotionHeader>
        <PageHeader
          eyebrow="Pricing"
          title="Pricing Approval"
          description="Prices changed on the cashier POS by the Local Admin. The POS keeps selling at the new price until you approve or reject it. Rejecting restores the previous price immediately. Sales already made are never changed."
        />
      </MotionHeader>

      <MotionReveal delay={0.04}>
        <CatalogCascadeFilters
          q={localQ}
          from={filters.from}
          to={filters.to}
          categoryId={filters.categoryId}
          subcategoryId={filters.subcategoryId}
          productId={filters.productId}
          variantTypeId={filters.variantTypeId}
          variantValueId={filters.variantValueId}
          status={filters.status}
          showSearch
          showDates
          showStatus
          statusOptions={STATUS_OPTIONS}
          categories={categories}
          subcategories={subcategories}
          title="Filter pricing approvals"
          description="Narrow price changes by date, category, product, variant, or approval status."
          idPrefix="pricing-approval"
          searchPlaceholder="Search name, code, barcode, user…"
          onSearchChange={onSearchChange}
          onChange={updateFilters}
          onReset={handleResetFilters}
        />
      </MotionReveal>

      <MotionReveal delay={0.06}>
        <SurfaceCard
          title="Pricing Approval"
          description="POS price updates awaiting review or previously resolved"
          actions={bulkActions}
        >
          {loading ? (
            <TableRowsSkeleton rows={5} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={TagIcon}
              title={isPending ? 'No price changes waiting' : 'Nothing to show'}
              description={
                isPending ? 'POS price changes will appear here for your approval.' : undefined
              }
            />
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-3 md:hidden">
                {showSelection && (
                  <div className="flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-2">
                    {selectAllCheckbox}
                    <span className="text-xs text-slate-500">Select all ({items.length})</span>
                  </div>
                )}
                {paging.slice.map((row) => {
                  const fullName = productDisplayName(row)
                  const code = displayItemCode({ ...row, id: row.productId })
                  return (
                    <article
                      key={row.id}
                      className="rounded-xl border border-border bg-slate-50/60 px-3 py-3"
                    >
                      <div className="flex items-start gap-3">
                        {showSelection && (
                          <Checkbox
                            className="mt-1"
                            checked={selected.has(row.id)}
                            onChange={() => toggle(row.id)}
                            aria-label={`Select ${fullName}`}
                          />
                        )}
                        <ProductImageCell
                          src={row.imageUrl}
                          name={fullName}
                          type={row.productType}
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div>
                            <TruncatedText
                              text={fullName}
                              lines={2}
                              className="text-sm font-semibold text-slate-900"
                            />
                            <p className="font-mono text-[11px] text-slate-400">{code}</p>
                            {row.productType ? (
                              <ProductTypePill type={row.productType} className="mt-1" />
                            ) : null}
                          </div>

                          <div className="text-xs">
                            <span className="text-slate-500">Previous: </span>
                            <span className="text-slate-500 line-through">
                              {format(row.oldPrice)}
                            </span>
                            <ArrowRight className="mx-1 inline size-3 text-slate-400" />
                            <span className="text-slate-500">New: </span>
                            <span className="font-bold text-slate-900">
                              {format(row.newPrice)}
                            </span>
                            {row.changeCount > 1 && (
                              <div className="mt-1">
                                <Badge variant="warning">
                                  {row.changeCount} changes combined
                                </Badge>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                            <div>
                              <span className="font-medium text-slate-800">
                                {row.changedBy || 'POS user'}
                              </span>{' '}
                              <span className="text-slate-400">· {changedByRoleLabel(row)}</span>
                            </div>
                            <span className="text-slate-500">{formatDateTime(row.changedAt)}</span>
                          </div>

                          <p className="text-xs font-medium text-slate-700">
                            {Number(row.unitsSold || 0)} unit(s) | {Number(row.salesCount || 0)}{' '}
                            sale(s)
                          </p>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <TableScroll className="rounded-lg">
                  <Table scroll={false} className="w-full border-separate border-spacing-0 text-sm">
                    <TableHeader>
                      <TableRow className="text-[11px] tracking-wide text-slate-500 uppercase">
                        {showSelection && (
                          <TableSelectHead className="w-11 align-middle">
                            {selectAllCheckbox}
                          </TableSelectHead>
                        )}
                        <TableHead className="align-middle font-semibold">Product</TableHead>
                        <TableHead className="align-middle font-semibold">Price change</TableHead>
                        <TableHead className="align-middle font-semibold">Changed by</TableHead>
                        <TableHead className="align-middle font-semibold">When</TableHead>
                        <TableHead className="text-right align-middle font-semibold">
                          Sold at new price
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paging.slice.map((row) => {
                        const fullName = productDisplayName(row)
                        const code = displayItemCode({ ...row, id: row.productId })
                        return (
                          <TableRow key={row.id} className="hover:bg-slate-50">
                            {showSelection && (
                              <TableSelectCell>
                                <Checkbox
                                  checked={selected.has(row.id)}
                                  onChange={() => toggle(row.id)}
                                  aria-label={`Select ${fullName}`}
                                />
                              </TableSelectCell>
                            )}
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <ProductImageCell
                                  src={row.imageUrl}
                                  name={fullName}
                                  type={row.productType}
                                />
                                <div className="min-w-0">
                                  <TruncatedText
                                    text={fullName}
                                    lines={2}
                                    className="font-semibold text-slate-900"
                                  />
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {code}
                                    </span>
                                    {row.productType ? (
                                      <ProductTypePill type={row.productType} />
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
                                <span className="text-xs text-slate-500">Previous:</span>
                                <span className="text-slate-500 line-through">
                                  {format(row.oldPrice)}
                                </span>
                                <ArrowRight className="size-3.5 text-slate-400" />
                                <span className="text-xs text-slate-500">New:</span>
                                <span className="text-base font-bold text-slate-900">
                                  {format(row.newPrice)}
                                </span>
                              </div>
                              {row.changeCount > 1 && (
                                <div className="mt-1">
                                  <Badge variant="warning">
                                    {row.changeCount} changes combined
                                  </Badge>
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              <p className="font-medium text-slate-800">
                                {row.changedBy || 'POS user'}
                              </p>
                              <p className="text-xs text-slate-500">{changedByRoleLabel(row)}</p>
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-slate-600">
                              {formatDateTime(row.changedAt)}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              <span className="font-semibold text-slate-900">
                                {Number(row.unitsSold || 0)} unit(s)
                              </span>
                              <span className="mx-1.5 text-slate-300">|</span>
                              <span className="text-slate-600">
                                {Number(row.salesCount || 0)} sale(s)
                              </span>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </TableScroll>
              </div>

              <TablePagination
                page={paging.page}
                pageCount={paging.pageCount}
                totalItems={paging.total}
                pageSize={paging.pageSize}
                onPageChange={paging.setPage}
                onPageSizeChange={paging.setPageSize}
              />
            </>
          )}
        </SurfaceCard>
      </MotionReveal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => !open && setConfirm(null)}
        variant={confirm === 'approve' ? 'success' : 'destructive'}
        title={confirm === 'approve' ? 'Approve POS prices?' : 'Reject POS prices?'}
        description={
          confirm === 'approve'
            ? `${selected.size} price change(s) become the official price.`
            : `${selected.size} price(s) go back to the previous price right away. ${totals.units} unit(s) already sold at the POS price stay on record and are tagged as price disputes.`
        }
        confirmLabel={confirm === 'approve' ? 'Approve' : 'Reject'}
        onConfirm={resolve}
        loading={mutating}
      />
    </div>
  )
}

export default PricingApprovalsPage
