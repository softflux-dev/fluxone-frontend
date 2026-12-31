import { useState } from 'react'
import { AppTopNav } from '@/layouts/Navbar/AppTopNav'
import { RoleSidebar } from '@/layouts/Navbar/RoleSidebar'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { ROLES } from '@/lib/constants'
import { getSideNavItemsForRole } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { homePathForRole } from '@/router/paths'

export function ModuleShell({ children }) {
  const { role } = useAuthSession()
  const items = getSideNavItemsForRole(role)
  const hasSidebar = items.length > 0
  const [unreadCount, setUnreadCount] = useState(0)

  return (
    <div className={cn('flex min-h-dvh', hasSidebar ? 'bg-card' : 'bg-background')}>
      {hasSidebar && (
        <RoleSidebar
          items={items}
          homeTo={homePathForRole(role)}
          toolsLabel={role === ROLES.B2B_ADMIN ? 'Company' : 'Manage'}
          unreadCount={unreadCount}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopNav hasSidebar={hasSidebar} onUnreadCountChange={setUnreadCount} />
        <main
          className={cn(
            'flex-1',
            hasSidebar && 'rounded-tl-2xl border-t border-l border-border bg-background sm:rounded-tl-3xl print:rounded-none print:border-0',
          )}
        >
      <div className={cn('px-3 py-3 sm:px-14 sm:py-12', !hasSidebar && 'mx-auto max-w-7xl')}>
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
