import { useState } from 'react'
import { AlertTriangle, Copy, Download, Eye, Receipt, Sparkles } from 'lucide-react'
import { api } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { PageHeader } from '@/components/shared/PageHeader'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { toastSuccess } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useAdminInvoices, ADMIN_INVOICES_PAGE_SIZE } from '@/hooks/admin/useAdminInvoices'
import { PlanLimitsCard } from '@/components/admin/PlanLimitsCard'

// Company Admin Invoices page (spec §7): plan first, then usage, upcoming invoice and invoices.
const money = (amount, currency) => `${currency} ${new Intl.NumberFormat('en-GB').format(amount)}`
const fmt = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
const range = (inv) => (inv.periodFrom ? `${fmt(inv.periodFrom)} – ${fmt(inv.periodTo)}` : 'One-time')

// Filter values are the API's status values; 'history' is every invoice except the upcoming one.
const STATUS_OPTIONS = [
  { value: 'history', label: 'All' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
]

// Status uses text and weight; colour only reinforces it.
const STATUS_CLASS = {
  Upcoming: 'border-slate-200 bg-slate-50 text-slate-700',
  Unpaid: 'border-amber-200 bg-amber-50 text-amber-800',
  Overdue: 'border-red-200 bg-red-50 text-red-700',
  Paid: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Cancelled: 'border-slate-200 bg-slate-100 text-slate-500',
}

function StatusBadge({ status }) {
  return (
    <span className={cn('inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold', STATUS_CLASS[status])}>
      {status}
    </span>
  )
}

// Below md the table becomes one card per invoice, so nothing needs sideways scrolling.
function InvoiceCard({ inv, action }) {
  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold break-all">{inv.id}</p>
          <p className="mt-0.5 text-xs text-slate-500">{range(inv)}</p>
        </div>
        <StatusBadge status={inv.status} />
      </div>
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div><dt className="text-slate-500">Issue</dt><dd className="mt-0.5 font-medium">{fmt(inv.issueDate)}</dd></div>
        <div><dt className="text-slate-500">Due</dt><dd className="mt-0.5 font-medium">{fmt(inv.dueDate)}</dd></div>
        <div className="text-right"><dt className="text-slate-500">Amount</dt><dd className="mt-0.5 font-semibold tnum">{money(inv.amount, inv.currency)}</dd></div>
      </dl>
      {action}
    </li>
  )
}

// Green below 80%, amber 80–99%, red at 100%, as in the spec. Unlimited shows the number only.
// One usage tile: the count, the limit, and the words that say how much is left (never colour alone).
function UsageTile({ row }) {
  const unlimited = row.limit === null
  const notIncluded = row.limit === 0
  const atLimit = !unlimited && !notIncluded && row.used >= row.limit
  const left = unlimited || notIncluded ? null : Math.max(0, row.limit - row.used)
  return (
    <li className={cn('rounded-xl p-3.5', atLimit ? 'bg-red-50 ring-1 ring-red-200' : 'bg-slate-50')}>
      <p className="text-xs font-medium text-slate-600">{row.label}</p>
      <p className="mt-1 tnum text-xl font-semibold">
        {row.used}
        <span className="ml-1 text-sm font-normal text-slate-500">{unlimited ? 'in use' : `of ${row.limit}`}</span>
      </p>
      <p className={cn('mt-1 text-xs', atLimit ? 'font-semibold text-red-700' : 'text-slate-500')}>
        {unlimited ? 'Unlimited' : notIncluded ? 'Not in your plan' : atLimit ? 'Limit reached' : `${left} left`}
      </p>
    </li>
  )
}

function CopyLine({ label, value }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      toastSuccess(`${label} copied.`)
    } catch {
      toastSuccess(`${label}: ${value}`)
    }
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5">
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="truncate text-sm font-semibold">{value}</p>
      </div>
      <Button variant="outline" size="sm" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
        <Copy className="size-4" aria-hidden />
        Copy
      </Button>
    </div>
  )
}

function InvoiceDetailDialog({ invoice, support, onClose }) {
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const downloadPdf = async () => {
    setDownloading(true)
    setDownloadError('')
    try {
      const r = await api(endpoints.admin.invoices.pdf(invoice.uid || invoice.id), { responseType: 'blob' })
      if (!r.success) throw new Error(r.error || 'The PDF could not be downloaded.')
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `${invoice.id}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setDownloadError(e.message || 'The PDF could not be downloaded.')
    } finally {
      setDownloading(false)
    }
  }
  const paid = invoice.status === 'Paid'
  const contact = invoice.status === 'Unpaid' || invoice.status === 'Overdue'
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invoice {invoice.id}</DialogTitle>
          <DialogDescription>{invoice.plan} · {invoice.type}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between"><StatusBadge status={invoice.status} /><span className="font-semibold tnum">{money(invoice.amount, invoice.currency)}</span></div>
          <dl className="grid grid-cols-2 gap-3">
            <dt className="text-slate-500">Billing period</dt><dd className="text-right">{range(invoice)}</dd>
            <dt className="text-slate-500">Issue date</dt><dd className="text-right">{fmt(invoice.issueDate)}</dd>
            <dt className="text-slate-500">Due date</dt><dd className="text-right">{fmt(invoice.dueDate)}</dd>
          </dl>
          {invoice.lines.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {invoice.lines.map((l) => (
                <li key={l.description} className="flex justify-between gap-3 px-3.5 py-2.5"><span>{l.description}</span><span className="tnum">{money(l.amount, invoice.currency)}</span></li>
              ))}
            </ul>
          )}
          {paid && (
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5">
              <dt className="text-slate-500">Paid on</dt><dd className="text-right">{fmt(invoice.paidAt)}</dd>
              <dt className="text-slate-500">Method</dt><dd className="text-right">{invoice.paymentMethod}</dd>
              <dt className="text-slate-500">Reference</dt><dd className="text-right">{invoice.paymentReference}</dd>
            </dl>
          )}
          {contact && (
            <p className="rounded-xl bg-slate-50 p-3.5 text-slate-700">
              For payment details, contact {[support.email, support.phone].filter(Boolean).join(' or ')}.
            </p>
          )}
        </div>
        {downloadError && <p role="alert" className="text-sm text-destructive">{downloadError}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={downloadPdf} disabled={downloading}>
            <Download className="size-4" aria-hidden />{downloading ? 'Preparing…' : 'Download PDF'}
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// The enterprise licence: one-time, paid in milestones. Shows progress, the schedule and the contract files.
const MILESTONE_STATUS = {
  paid: 'Paid', scheduled: 'Not yet issued', unpaid: 'Unpaid', overdue: 'Overdue', cancelled: 'Cancelled',
}

function LicenceFileButton({ kind, label, available }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const download = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await api(endpoints.admin.invoices.licenceFile(kind), { responseType: 'blob' })
      if (!r.success) throw new Error(r.error || 'The file could not be downloaded.')
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `${kind}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setError(e.message || 'The file could not be downloaded.')
    } finally {
      setBusy(false)
    }
  }
  if (!available) return <p className="text-sm text-slate-500">{label}: not on file yet.</p>
  return (
    <div className="space-y-1">
      <Button variant="outline" size="sm" onClick={download} disabled={busy}>
        <Download className="size-4" aria-hidden />{busy ? 'Preparing…' : label}
      </Button>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function LicenceCard({ license }) {
  const pct = license.milestones.length > 0 ? Math.round((license.paidCount / license.milestones.length) * 100) : 0
  return (
    <div className="mt-4 space-y-4 rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">Licence</p>
          <p className="text-sm font-semibold">{license.name}</p>
          <p className="font-mono text-xs text-slate-500">{license.licenceId}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt className="text-slate-500">Issue date</dt><dd className="text-right font-medium">{fmt(license.issueDate)}</dd>
          {license.productName && (<><dt className="text-slate-500">Product</dt><dd className="text-right font-medium">{license.productName}</dd></>)}
          <dt className="text-slate-500">Licence fee</dt><dd className="text-right font-medium tnum">{money(license.fee, overview?.currency || 'PKR')}</dd>
        </dl>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>{license.fullyPaid ? 'Fully paid' : `${license.paidCount} of ${license.milestones.length} milestones paid`}</span>
          <span className="tnum">{pct}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Milestones paid">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        {license.incompleteAtIssueDate && (
          <p className="mt-2 text-xs font-semibold text-amber-800">Payment is incomplete at the licence issue date.</p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2">Milestone</th>
              <th className="px-3 py-2">Send date</th>
              <th className="px-3 py-2">Due</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {license.milestones.map((m) => (
              <tr key={m.seq} className="border-t border-slate-100">
                <td className="px-3 py-2">{m.seq}. {m.name}</td>
                <td className="px-3 py-2 text-xs whitespace-nowrap">{fmt(m.sendOn)}</td>
                <td className="px-3 py-2 text-xs whitespace-nowrap">{fmt(m.dueDate)}</td>
                <td className="px-3 py-2 text-right tnum whitespace-nowrap">{money(m.amount, overview?.currency || 'PKR')}</td>
                <td className="px-3 py-2 text-xs font-medium">{MILESTONE_STATUS[m.status] || m.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3">
        <LicenceFileButton kind="contract" label="Download contract" available={license.files.contract} />
        <LicenceFileButton kind="signed" label="Download signed copy" available={license.files.signed} />
      </div>
    </div>
  )
}

function UpgradeDialog({ support, onClose }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upgrade your plan</DialogTitle>
          <DialogDescription>To upgrade your plan, please contact our support team.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2.5">
          <CopyLine label="Support email" value={support.email} />
          <CopyLine label="Support phone" value={support.phone} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function InvoicesPage() {
  const [statusFilter, setStatusFilter] = useState('history')
  const [page, setPage] = useState(1)
  const [viewing, setViewing] = useState(null)
  const [upgrading, setUpgrading] = useState(false)

  const { overview, items, pagination, loading, error } = useAdminInvoices({
    status: statusFilter === 'history' ? 'history' : statusFilter,
    page,
    limit: ADMIN_INVOICES_PAGE_SIZE,
  })

  const plan = overview?.plan
  const support = overview?.support || { email: '', phone: '' }
  const upcoming = overview?.next
  const banners = overview?.banners || []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="Your current plan, how much of it you use, and your invoices."
        actions={<Button variant="brand" onClick={() => setUpgrading(true)}><Sparkles className="size-4" aria-hidden />Upgrade plan</Button>}
      />

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {banners.length > 0 && (
        <div className="space-y-2">
          {banners.map((b) => (
            <div
              key={b.text}
              role={b.tone === 'red' ? 'alert' : undefined}
              className={cn(
                'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
                b.tone === 'red' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900',
              )}
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{b.text}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <SurfaceCard title="Current plan" description="Changes to your plan take effect from your next billing cycle.">
          {plan ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold">{plan.name}</span>
                <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">{plan.type}</span>
              </div>
              <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                <div><dt className="text-xs text-slate-500">Price</dt><dd className="mt-1 text-sm font-semibold tnum">{money(plan.price, overview.currency)} / {plan.cycle}</dd></div>
                <div><dt className="text-xs text-slate-500">Plan started</dt><dd className="mt-1 text-sm font-semibold">{fmt(plan.startDate)}</dd></div>
                {!plan.license && <div><dt className="text-xs text-slate-500">Next billing date</dt><dd className="mt-1 text-sm font-semibold">{fmt(plan.nextBillingDate)}</dd></div>}
              </dl>
              {plan.license && <LicenceCard license={plan.license} />}
              {plan.pendingPayment && (
                <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">This plan starts once its first invoice is paid. Until then, your previous plan's limits apply.</p>
              )}
              {overview.scheduled && (
                <p className="mt-4 text-sm text-slate-600">Scheduled: {overview.scheduled.name} from {fmt(String(overview.scheduled.startsAt).slice(0, 10))}.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-600">{overview ? "No plan is assigned to your company yet. Contact support." : "Loading your plan…"}</p>
          )}
        </SurfaceCard>

        <SurfaceCard title="Upcoming invoice" description="Issued on the date shown. Payment is made outside the system.">
          {upcoming ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold">{upcoming.id}</span>
                <StatusBadge status={upcoming.status} />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div><dt className="text-xs text-slate-500">Period</dt><dd className="mt-1 text-sm font-semibold">{range(upcoming)}</dd></div>
                <div><dt className="text-xs text-slate-500">Issue</dt><dd className="mt-1 text-sm font-semibold">{fmt(upcoming.issueDate)}</dd></div>
                <div><dt className="text-xs text-slate-500">Due</dt><dd className="mt-1 text-sm font-semibold">{fmt(upcoming.dueDate)}</dd></div>
                <div><dt className="text-xs text-slate-500">Amount</dt><dd className="mt-1 text-sm font-semibold tnum">{money(upcoming.amount, upcoming.currency)}</dd></div>
              </dl>
            </>
          ) : (
            <p className="text-sm text-slate-600">No upcoming invoice.</p>
          )}
        </SurfaceCard>
      </div>

      {overview && overview.usage.length > 0 && (
        <SurfaceCard title="Usage" description="Counted from your records. Lowering a limit never deletes anything.">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            {overview.usage.map((row) => <UsageTile key={row.key} row={row} />)}
          </ul>
        </SurfaceCard>
      )}

      <PlanLimitsCard />

      <SurfaceCard title="Invoices" description="Newest first." padding="none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
          <label className="flex w-full items-center gap-2 text-sm sm:w-auto">
            <span className="text-slate-600">Status</span>
            <NativeSelect value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} aria-label="Filter invoices by status" className="h-9 w-40 max-sm:w-full">
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </NativeSelect>
          </label>
        </div>
        {loading && items.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">Loading invoices…</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-sm text-slate-500">
            <Receipt className="size-6" aria-hidden />
            No invoices with this status.
          </div>
        ) : (
          <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 sm:px-5">Invoice</th>
                  <th className="px-3 py-2.5">Billing period</th>
                  <th className="px-3 py-2.5">Issue</th>
                  <th className="px-3 py-2.5">Due</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 sm:px-5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {items.map((inv) => (
                  <tr key={inv.uid} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap sm:px-5">{inv.id}</td>
                    <td className="px-3 py-3 text-xs whitespace-nowrap">{range(inv)}</td>
                    <td className="px-3 py-3 text-xs whitespace-nowrap">{fmt(inv.issueDate)}</td>
                    <td className="px-3 py-3 text-xs whitespace-nowrap">{fmt(inv.dueDate)}</td>
                    <td className="px-3 py-3 text-right tnum whitespace-nowrap">{money(inv.amount, inv.currency)}</td>
                    <td className="px-3 py-3"><StatusBadge status={inv.status} /></td>
                    <td className="px-4 py-3 text-right sm:px-5">
                      <button
                        type="button"
                        onClick={() => setViewing(inv)}
                        aria-label={`View invoice ${inv.id}`}
                        title="View"
                        className="grid size-8 place-items-center rounded-lg text-slate-600 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <Eye className="size-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-slate-100 md:hidden">
            {items.map((inv) => (
              <InvoiceCard key={inv.uid} inv={inv} action={
                <Button variant="outline" size="sm" className="w-full" onClick={() => setViewing(inv)}>View<span className="sr-only"> invoice {inv.id}</span></Button>
              } />
            ))}
          </ul>
          </>
        )}
        {pagination.total > ADMIN_INVOICES_PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm sm:px-5">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span className="text-slate-600">Page {page} of {pagination.pageCount}</span>
            <Button variant="outline" size="sm" disabled={page >= pagination.pageCount} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        )}
      </SurfaceCard>

      {viewing && <InvoiceDetailDialog invoice={viewing} support={support} onClose={() => setViewing(null)} />}
      {upgrading && <UpgradeDialog support={support} onClose={() => setUpgrading(false)} />}
    </div>
  )
}

export { InvoicesPage }
