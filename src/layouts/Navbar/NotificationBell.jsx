import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchInventoryDashboard } from '@/rtk/features/dashboard/inventoryDashboardSlice'
import { useAppDispatch, useAppSelector } from '@/rtk/hooks'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/hooks/shared/useNotifications'
import { PATHS } from '@/router/paths'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { ROLES } from '@/lib/constants'
import { BranchCapsule } from '@/components/shared/BranchRoleCapsules'
import { displayNotification } from '@/lib/notificationDisplay'
import { cn } from '@/lib/utils'
import { TableRowsSkeleton } from '@/components/ui/skeleton'

function formatRelative(value) {
  if (!value) return ''
  const then = new Date(value).getTime()
  const diff = Date.now() - then
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

// Shared Admin + BM + IM bell — dropdown + deep-link via notification.linkPath
export function NotificationBell({ className, onUnreadCountChange }) {
  const { role } = useAuthSession()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const location = useLocation()
  const dashboard =
    role === ROLES.INVENTORY_MANAGER && location.pathname.replace(/\/$/, '') === PATHS.inventory.root
  const panels = useAppSelector((s) => s.inventoryDashboard.panels)
  const inbox = dashboard ? panels.notifications : null
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const rootRef = useRef(null)

  const notificationsPath =
    role === ROLES.B2B_ADMIN
      ? PATHS.admin.notifications
      : role === ROLES.INVENTORY_MANAGER
        ? PATHS.inventory.notifications
        : PATHS.branch.notifications

  const refresh = useCallback(() => {
    return fetchNotifications({ limit: 8 }).then((res) => {
      if (res.success && res.data) {
        const unread = res.data.unreadCount || 0
        setItems(res.data.items || [])
        setUnreadCount(unread)
        onUnreadCountChange?.(unread)
      }
    })
  }, [onUnreadCountChange])

  useEffect(() => {
    if (dashboard) {
      onUnreadCountChange?.(inbox?.unreadCount || 0)
      return
    }
    void refresh()
    const timer = setInterval(() => void refresh(), 60_000)
    return () => clearInterval(timer)
  }, [refresh, dashboard, inbox, onUnreadCountChange])

  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    // Prevent background scroll when panel is open on small screens
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches) {
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open])

  const openDropdown = async () => {
    setOpen(!open)
    if (open || dashboard) return
    setLoading(true)
    try {
      await refresh()
    } finally {
      setLoading(false)
    }
  }

  const showCount = dashboard ? inbox?.unreadCount || 0 : unreadCount
  const rows = dashboard ? inbox?.items || [] : items
  const syncRead = () => (dashboard ? dispatch(fetchInventoryDashboard()) : refresh())
  const handleClickItem = async (n) => {
    if (!n.isRead) {
      await markNotificationRead(n.id)
    }
    setOpen(false)
    // Restrict approval-flow redirection to Inventory Manager only
    const isApprovalLink = n.linkPath?.includes('pricing-approvals')
    const canOpen = !(isApprovalLink && role !== ROLES.INVENTORY_MANAGER)
    if (canOpen) {
      if (role === ROLES.BRANCH_MANAGER && n.type === 'custom_variant_catalog') {
        navigate(PATHS.branch.logs)
      } else {
        const product = n.meta?.productId || n.entityId
        const target =
          role !== ROLES.INVENTORY_MANAGER
            ? null
            : ['daily_price_pending', 'daily_price_not_set'].includes(n.type)
              ? PATHS.inventory.control + '?daily=1'
              : n.type === 'pos_price_change'
                ? PATHS.inventory.pricingApprovals
                : product && /threshold|out_of_stock/.test(n.type)
                  ? PATHS.inventory.productsEdit(product)
                  : n.meta?.orderId
                    ? PATHS.inventory.ordersDetail(n.meta.orderId)
                    : null
        navigate(target || n.linkPath || notificationsPath)
      }
    }
    if (!dashboard) void refresh()
  }

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="relative size-9 rounded-full text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-muted"
        aria-label={showCount > 0 ? `Notifications, ${showCount} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={openDropdown}
      >
        <span className="relative" aria-hidden="true">
          <Bell className="size-5" />
          {showCount > 0 && (
            <span className="absolute -top-2 -right-2 rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {showCount.toLocaleString('en-US')}
            </span>
          )}
        </span>
      </Button>

      {open ? (
        <>
          {/* Mobile scrim — keeps panel readable / tappable outside */}
          <button
            type="button"
            aria-label="Close notifications"
            className="fixed inset-0 z-40 bg-slate-900/30 sm:hidden"
            onClick={() => setOpen(false)}
          />
          <div
            className={cn(
              // Flex column so header + footer stay pinned; only the list scrolls
              'z-50 flex max-h-[min(28rem,calc(100dvh-4.5rem))] flex-col overflow-hidden rounded-xl border border-border bg-white shadow-lg dark:bg-card',
              // Mobile: fixed sheet under header
              'fixed top-14 right-3 left-3',
              // Desktop: anchored to bell
              'sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2 sm:w-[min(26rem,calc(100vw-1.5rem))] sm:max-h-96',
            )}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Notifications</p>
              <div className="flex items-center gap-2">
                {showCount > 0 ? (
                  <button
                    type="button"
                    className="cursor-pointer text-xs font-medium text-[#8E238F] hover:underline dark:text-[#c084c1]"
                    onClick={async () => {
                      await markAllNotificationsRead()
                      void syncRead()
                    }}
                  >
                    Mark all as read
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-label="Close notifications"
                  className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 sm:hidden dark:hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {dashboard && panels.errors?.notifications ? (
                <button className="p-4 text-primary" onClick={syncRead}>
                  Unable to load notifications · Retry
                </button>
              ) : loading && !rows.length ? (
                <TableRowsSkeleton rows={3} className="px-2 py-2" />
              ) : rows.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-slate-400">No notifications yet</p>
              ) : (
                rows.map((n) => {
                  const { title, body, branchName } = displayNotification(n)
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleClickItem(n)}
                      className={cn(
                        'flex w-full cursor-pointer flex-col gap-1 border-b border-slate-100 px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:border-border dark:hover:bg-muted',
                        !n.isRead && 'bg-blue-50 dark:bg-accent/50',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug break-words text-slate-900 dark:text-slate-100">
                          <Bell className="mr-2 inline size-3.5" />
                          {title}
                        </p>
                        {!n.isRead ? (
                          <span className="mt-1 size-2 shrink-0 rounded-full bg-[#8E238F]" />
                        ) : null}
                      </div>
                      {branchName ? (
                        <div className="min-w-0 max-w-full">
                          <BranchCapsule branchName={branchName} />
                        </div>
                      ) : null}
                      {body ? (
                        <p className="line-clamp-1 break-words text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {body}
                        </p>
                      ) : null}
                      <p className="text-[11px] text-slate-400">
                        {dashboard
                          ? new Date(n.createdAt).toLocaleString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                              timeZone: panels.timeZone,
                            })
                          : formatRelative(n.createdAt)}{' '}
                        · Open →
                      </p>
                    </button>
                  )
                })
              )}
            </div>

            <button
              type="button"
              className="w-full shrink-0 cursor-pointer border-t border-border bg-white px-3 py-3 text-center text-xs font-semibold text-[#8E238F] hover:bg-slate-50 dark:bg-card dark:text-[#c084c1] dark:hover:bg-muted"
              onClick={() => {
                setOpen(false)
                navigate(notificationsPath)
              }}
            >
              See all notifications
            </button>
          </div>
        </>
      ) : null}
    </div>
  )
}
