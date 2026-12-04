import { useNavigate } from 'react-router-dom'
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


// Outline buttons: keep border + text readable on dark surfaces
const OUTLINE_DARK =
  'dark:border-slate-600 dark:bg-transparent dark:text-slate-100 dark:hover:bg-slate-800 dark:disabled:text-slate-500'

// Full notification inbox — mark as read only (no wipe / delete from inbox)
export function NotificationsPage() {
  const navigate = useNavigate()
  const { role } = useAuthSession()
  const [filter, setFilter] = useState('all') // all | unread
  const [sortOrder, setSortOrder] = useState('newest') // newest | oldest
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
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
const hasActiveFilters = Boolean(fromDate || toDate || sortOrder !== 'newest')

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

  // Production pattern — mark all read, never delete the inbox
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
        <SurfaceCard title="Your notifications" description={`${unreadCount} unread`}>
          <div className="mb-4 rounded-xl border border-border bg-white p-4 dark:border-slate-700 dark:bg-slate-900/70">
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
        From
      </label>
      <input
        type="date"
        value={fromDate}
        max={toDate || undefined}
        onChange={(e) => { setFromDate(e.target.value); setPage(1) }}
        className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
      />
    </div>

    <div>
      <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
        To
      </label>
      <input
        type="date"
        value={toDate}
        min={fromDate || undefined}
        onChange={(e) => { setToDate(e.target.value); setPage(1) }}
        className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
      />
    </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Sort
              </label>
              <select
                value={sortOrder}
                onChange={(e) => { setSortOrder(e.target.value); setPage(1) }}
                className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="newest">Newest to oldest</option>
                <option value="oldest">Oldest to newest</option>
              </select>
            </div>

            <div className="flex items-end">
              {hasActiveFilters ? (
                <Button type="button" variant="outline" className={OUTLINE_DARK} onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          </div>

          {dateError ? (
            <p className="mt-2 text-xs text-red-600">"From" date cannot be after "To" date.</p>
          ) : null}
        </div>
          <div ref={listTopRef} className="mb-4 flex gap-2">
            <Button
              size="sm"
              variant={filter === 'all' ? 'brand' : 'outline'}
              className={filter === 'all' ? undefined : OUTLINE_DARK}
                 onClick={() => changeFilter('all')}           
                  >
              All
            </Button>
            <Button
              size="sm"
              variant={filter === 'unread' ? 'brand' : 'outline'}
              className={filter === 'unread' ? undefined : OUTLINE_DARK}
              onClick={() => changeFilter('unread')}
            >
              Unread
            </Button>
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

export default NotificationsPage