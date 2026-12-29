import { useNavigate } from 'react-router-dom'
import { PATHS } from '@/router/paths'
import { PageHeader } from '@/components/shared/PageHeader'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Button } from '@/components/ui/button'
import { toastError, toastSuccess } from '@/lib/toast'
import { BranchCapsule } from '@/components/shared/BranchRoleCapsules'
import { displayNotification } from '@/lib/notificationDisplay'
import { DateTimeLines } from '@/components/shared/DateTimeLines'
import { cn } from '@/lib/utils'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { useNotificationsInbox } from '@/hooks/shared/useNotifications'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { ROLES } from '@/lib/constants'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { TABLE_PAGE_SIZE_OPTIONS } from '@/lib/tablePagination'
import { DateRangeFields } from '@/components/shared/DateRangeFields'
import { ArrowDownNarrowWide, ArrowUpWideNarrow, Calendar, ChevronDown } from 'lucide-react'
import { formatDateLine } from '@/lib/formatDateTime'

// Outline buttons: keep border + text readable on dark surfaces
const OUTLINE_DARK =
  'dark:border-slate-600 dark:bg-transparent dark:text-slate-100 dark:hover:bg-slate-800 dark:disabled:text-slate-500'

// Full notification inbox — mark as read only (no wipe / delete from inbox)
export function NotificationsPage() {
  const navigate = useNavigate()
  const { role } = useAuthSession()
  const [filter, setFilter] = useState('all') // all | unread
  const [sortOrder, setSortOrder] = useState('newest') // newest | oldest
  const SortIcon = sortOrder === 'newest' ? ArrowDownNarrowWide : ArrowUpWideNarrow
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [showDateRange, setShowDateRange] = useState(false)
  const onLoadError = useCallback(
    (message) => toastError(message || 'Failed to load notifications'),
    [],
  )
  const { items, unreadCount, loading, mutating, markRead, markAll } = useNotificationsInbox({
    filter,
    onLoadError,
  })

 const listTopRef = useRef(null)

const dateError = Boolean(fromDate && toDate && fromDate > toDate)
const dateRangeLabel =
  fromDate || toDate
    ? `${fromDate ? formatDateLine(`${fromDate}T00:00:00`) : 'Any start'} – ${
        toDate ? formatDateLine(`${toDate}T00:00:00`) : 'Any end'
      }`
    : 'All time'

const filteredItems = useMemo(() => {
  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null
  const toMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null

  return [...items]
    .filter((n) => {
      const t = new Date(n.createdAt).getTime()
      if (fromMs !== null && t < fromMs) return false
      if (toMs !== null && t > toMs) return false
      return true
    })
    .sort((a, b) => {
      const diff = new Date(a.createdAt) - new Date(b.createdAt)
      return sortOrder === 'newest' ? -diff : diff
    })
}, [items, fromDate, toDate, sortOrder])

const { page, setPage, pageSize, setPageSize, total, slice: pageItems } =
  useClientPagination(filteredItems)

const changeFilter = (next) => {
  setFilter(next)
  setPage(1)
}
const resetFilters = () => {
  setFromDate('')
  setToDate('')
  setSortOrder('newest')
  setPage(1)
}
const start = total === 0 ? 0 : (page - 1) * pageSize + 1
const end = Math.min(page * pageSize, total)
const isLast = page * pageSize >= total



  const handleMarkRead = async (id) => {
    const res = await markRead(id)
    if (!res.success) {
      toastError(res.error || 'Failed to mark as read')
    }
  }

  // Production pattern — It will mark all read, never delete the inbox
  const handleMarkAll = async () => {
    const res = await markAll()
    if (!res.success) {
      toastError(res.error || 'Failed to mark all as read')
      return
    }
    toastSuccess('All notifications marked as read')
  }

  const openItem = async (n) => {
    if (!n.isRead) await handleMarkRead(n.id)
    if (role === ROLES.BRANCH_MANAGER && n.type === 'custom_variant_catalog') {
      navigate(PATHS.branch.logs)
      return
    }
    const isApprovalLink = n.linkPath?.includes('pricing-approvals')
    const canOpen = !(isApprovalLink && role !== ROLES.INVENTORY_MANAGER)
    if (n.linkPath && canOpen) navigate(n.linkPath)
  }

  return (
    <div className="space-y-6 pb-8">
      <MotionHeader>
        <PageHeader
          eyebrow="Inbox"
          title="Notifications"
          description="All alerts for your account — mark as read to clear the unread badge"
          actions={
            unreadCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                className={OUTLINE_DARK}
                disabled={mutating}
                onClick={handleMarkAll}
              >
                Mark all as read
              </Button>
            ) : null
          }
        />
      </MotionHeader>

      <MotionReveal>
      <SurfaceCard title="Your notifications">
   
  <div ref={listTopRef} className="mb-4">
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex shrink-0 items-center gap-2">
      {['all', 'unread'].map((tab) => (
        <Button
          key={tab}
          type="button"
          variant={filter === tab ? 'brand' : 'outline'}
          className={cn(
            'h-11 rounded-xl px-4',
            filter !== tab && OUTLINE_DARK,
          )}
          aria-pressed={filter === tab}
          onClick={() => changeFilter(tab)}
        >
          {tab === 'all' ? 'All' : 'Unread'}
          {tab === 'unread' && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs tabular-nums',
                filter === tab
                  ? 'bg-white/20'
                  : 'bg-slate-100 dark:bg-white/10',
              )}
            >
              {unreadCount}
            </span>
          )}
        </Button>
      ))}
    </div>

    <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:ml-auto sm:w-auto sm:justify-end">
      <div className="flex max-w-full flex-wrap items-center gap-2 sm:flex-nowrap">
        <Button
          type="button"
          variant="outline"
          className={cn('h-11 min-w-0 max-w-full justify-start rounded-xl', OUTLINE_DARK)}
          aria-expanded={showDateRange}
          aria-controls="notification-date-range"
          onClick={() => setShowDateRange((open) => !open)}
        >
          <Calendar className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Date range: {dateRangeLabel}</span>
          <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
        </Button>
        <div id="notification-date-range" className="max-w-full" hidden={!showDateRange}>
          <DateRangeFields
            idPrefix="notification-date"
            from={fromDate}
            to={toDate}
            compact
            showIcon={false}
            className="max-w-full sm:h-11 sm:flex-nowrap"
            onChange={({ from, to }) => {
              setFromDate(from)
              setToDate(to)
              setPage(1)
            }}
          />
        </div>
      </div>

      <div className="relative max-w-full">
        <SortIcon
  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-600 dark:text-slate-200"
  aria-hidden="true"
/>
        <select
          aria-label="Sort notifications"
          value={sortOrder}
          onChange={(e) => {
            setSortOrder(e.target.value)
            setPage(1)
          }}
         className="h-11 w-52 max-w-full appearance-none rounded-xl border border-border bg-white pl-9 pr-9 text-sm text-slate-900 outline-hidden dark:border-slate-600 dark:bg-transparent dark:text-slate-100"
        >
          <option value="newest">Newest to oldest</option>
          <option value="oldest">Oldest to newest</option>
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-600 dark:text-slate-200"
          aria-hidden="true"
        />
      </div>

      <button
        type="button"
        className="h-11 rounded-md px-2 text-sm font-medium text-[#8E238F] hover:underline focus-visible:outline focus-visible:outline-2 dark:text-purple-300"     
        onClick={resetFilters}
      >
        Clear filters
      </button>
    </div>
  </div>

  {dateError && (
    <p className="mt-2 text-xs text-red-600 dark:text-red-400">
      “From” date cannot be after “To” date.
    </p>
  )}
</div>
          {loading ? (
            <TableRowsSkeleton rows={4} className="px-1" />
                  ) : filteredItems.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-300">
              {fromDate || toDate
                ? 'No notifications found for the selected filters.'
                : 'No notifications'}
            </p>
          ) : (
            <>
              {/* Each notification is its own card: spacing + border + state background */}
              <ul className="space-y-3">
                {pageItems.map((n) => {
                  const { title, body, branchName } = displayNotification(n)

                  return (
                    <li
                      key={n.id}
                      className={cn(
                        'flex items-start gap-3 rounded-xl border px-4 py-3 transition-colors',
                        n.isRead
                          ? 'border-border bg-white dark:border-slate-700 dark:bg-slate-900/70'
                          : 'border-purple-200 bg-purple-50/60 dark:border-purple-400/30 dark:bg-purple-500/15',
                      )}
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 cursor-pointer text-left"
                        onClick={() => openItem(n)}
                      >
                        <div className="flex items-center gap-2">
                          {!n.isRead ? (
                            <span className="size-2 shrink-0 rounded-full bg-[#8E238F] dark:bg-purple-400" />
                          ) : (
                            <span className="size-2 shrink-0" />
                          )}

                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {title}
                          </p>
                        </div>

                        {branchName ? (
                          <div className="mt-1 min-w-0 max-w-full pl-4">
                            <BranchCapsule branchName={branchName} />
                          </div>
                        ) : null}

                        {body ? (
                          <p className="mt-1 pl-4 whitespace-normal break-words text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {body}
                          </p>
                        ) : null}

                        <div className="mt-2 pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                          <DateTimeLines
                            value={n.createdAt}
                            timeClassName="text-[11px] text-slate-500 dark:text-slate-400"
                          />

                          {n.linkPath && !(n.linkPath.includes('pricing-approvals') && role !== ROLES.INVENTORY_MANAGER) ? (
                            <span className="mt-1 block text-xs font-medium text-[#8E238F] underline-offset-2 hover:underline dark:text-purple-300">
                              Click to open
                            </span>
                          ) : null}
                        </div>
                      </button>

                      <div className="flex shrink-0 gap-1">
                        {!n.isRead ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs text-[#8E238F] hover:bg-purple-100 dark:text-purple-300 dark:hover:bg-purple-500/20 dark:hover:text-purple-200"
                            onClick={() => handleMarkRead(n.id)}
                          >
                            Mark read
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>

             <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm dark:border-slate-700">
  <div className="flex items-center gap-3 text-slate-500 dark:text-slate-300">
    <span>Rows per page:</span>
    <select
      value={pageSize}
      onChange={(e) => setPageSize(e.target.value)}
      className="rounded-md border border-border bg-white px-2 py-1 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
    >
      {TABLE_PAGE_SIZE_OPTIONS.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
    <span>{start}–{end} of {total}</span>
  </div>

  <div className="flex gap-2">
    <Button
      size="sm"
      variant="outline"
      className={OUTLINE_DARK}
      disabled={page === 1}
      onClick={() => { setPage(page - 1); listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
    >
      ‹ Prev
    </Button>
    <Button
      size="sm"
      variant="outline"
      className={OUTLINE_DARK}
      disabled={isLast}
      onClick={() => { setPage(page + 1); listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
    >
      Next ›
    </Button>
  </div>
</div>
            </>
          )}
        </SurfaceCard>
      </MotionReveal>
    </div>
  )
}
