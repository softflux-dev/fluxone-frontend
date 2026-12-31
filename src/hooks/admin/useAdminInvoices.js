import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'

export const ADMIN_INVOICES_PAGE_SIZE = 10

const CYCLE_LABEL = { monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly', one_time: 'One-time' }
const STATUS_LABEL = { upcoming: 'Upcoming', unpaid: 'Unpaid', overdue: 'Overdue', paid: 'Paid', cancelled: 'Cancelled' }
const TYPE_LABEL = { subscription: 'Subscription', custom: 'Custom', enterprise: 'Enterprise License', manual: 'Manual' }

// Company billing overview: plan, usage, the next invoice and banners (spec 7).
function mapOverview(data) {
  const plan = data?.plan
  return {
    plan: plan && {
      name: plan.name,
      type: plan.type,
      price: Number(plan.price) || 0,
      cycle: CYCLE_LABEL[plan.billingCycle] || plan.billingCycle,
      startDate: plan.startedAt ? String(plan.startedAt).slice(0, 10) : null,
      nextBillingDate: plan.nextBillingDate,
      pendingPayment: Boolean(plan.pendingPayment),
      license: plan.license || null,
    },
    scheduled: data?.scheduled || null,
    next: data?.nextInvoice ? mapInvoice({ ...data.nextInvoice, id: data.nextInvoice.displayId, status: 'upcoming', type: 'subscription' }) : null,
    usage: (data?.usage || []).map((row) => ({
      key: row.key,
      label: row.label,
      used: row.used,
      limit: row.limit?.unlimited ? null : row.limit?.value ?? null,
    })),
    banners: data?.banners || [],
    support: { email: data?.support?.email || '', phone: data?.support?.phone || '' },
    currency: data?.currency || 'PKR',
  }
}

// Invoice list row or detail, mapped to the names the page uses.
export function mapInvoice(i) {
  return {
    id: i.displayId || i.id,
    uid: i.id,
    plan: i.planName || '—',
    type: TYPE_LABEL[i.type] || i.type,
    periodFrom: i.periodStart || null,
    periodTo: i.periodEnd || null,
    issueDate: i.issueDate,
    dueDate: i.dueDate,
    amount: Number(i.amount) || 0,
    currency: i.currency || 'PKR',
    status: STATUS_LABEL[i.status] || i.status,
    lines: (Array.isArray(i.items) ? i.items : []).map((x) => ({ description: x.description, amount: Number(x.amount) || 0 })),
    paidAt: i.paidAt ? String(i.paidAt).slice(0, 10) : null,
    paymentMethod: i.paymentMethod || null,
    paymentReference: i.paymentReference || null,
  }
}

// Loads the company's billing overview and one page of invoices.
// status: 'history' (everything except the upcoming invoice), or a lowercase status, or undefined for all.
export function useAdminInvoices({ status, page = 1, limit = ADMIN_INVOICES_PAGE_SIZE } = {}) {
  const [overview, setOverview] = useState(null)
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit, total: 0, pageCount: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const loadOverview = useCallback(async () => {
    const result = await apiClient.get(endpoints.admin.invoices.overview)
    if (result.success) setOverview(mapOverview(result.data))
    else setError(result.error || 'Failed to load billing')
    return result
  }, [])

  const loadList = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await apiClient.get(endpoints.admin.invoices.list, { status, page, limit })
    if (!result.success) {
      setItems([])
      setError(result.error || 'Failed to load invoices')
    } else {
      const data = result.data || {}
      setItems((data.items || []).map(mapInvoice))
      const total = Number(data.total) || 0
      setPagination({ page: data.page || page, limit, total, pageCount: Math.max(1, Math.ceil(total / limit)) })
    }
    setLoading(false)
    return result
  }, [status, page, limit])

  useEffect(() => { void loadOverview() }, [loadOverview])
  useEffect(() => { void loadList() }, [loadList])

  return {
    overview,
    items,
    pagination,
    loading,
    error,
    reload: async () => { await Promise.all([loadOverview(), loadList()]) },
  }
}
