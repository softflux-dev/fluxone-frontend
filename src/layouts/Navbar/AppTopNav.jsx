import { useEffect, useMemo, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { AppSideNav } from '@/layouts/Navbar/AppSideNav'
import { UserMenu } from '@/layouts/Navbar/UserMenu'
import { NotificationBell } from '@/layouts/Navbar/NotificationBell'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { BRAND, ROLES } from '@/lib/constants'
import { getNavItemsForRole, getSideNavItemsForRole } from '@/lib/nav'
import { cn } from '@/lib/utils'

const DESKTOP_QUERY = '(min-width: 768px)'

function useIsDesktop() {
  const [matches, setMatches] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia(DESKTOP_QUERY).matches,
  )

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY)
    const onChange = () => setMatches(media.matches)
    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  return matches
}

function mergeNav(primary, side) {
  const seen = new Set()
  const merged = []
  for (const item of [...primary, ...side]) {
    if (seen.has(item.to)) continue
    seen.add(item.to)
    merged.push(item)
  }
  return merged
}

function TopNavLinks({ items, hasSidebar }) {
  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        'h-full min-w-0 flex-1 items-stretch gap-1 overflow-x-auto',
        hasSidebar ? 'flex [scrollbar-width:none]' : 'hidden md:flex',
      )}
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'relative flex shrink-0 cursor-pointer items-center px-2 text-sm font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-3',
              isActive
                ? 'text-[#8E238F] dark:text-[#c084c1]'
                : 'text-slate-800 hover:text-[#8E238F] dark:text-slate-200 dark:hover:text-[#c084c1]',
            )
          }
        >
          {({ isActive }) => (
            <>
              {item.label}
              {isActive ? (
                <span
                  className="absolute right-0 bottom-0 left-0 h-[3px]"
                  style={{ background: BRAND.purple }}
                />
              ) : null}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export function AppTopNav({ className, hasSidebar = false, onUnreadCountChange }) {
  const { role } = useAuthSession()
  const items = getNavItemsForRole(role)
  const showBell =
    role === ROLES.B2B_ADMIN ||
    role === ROLES.BRANCH_MANAGER ||
    role === ROLES.INVENTORY_MANAGER
  return (
    <header
      className={cn(
        'sticky top-0 z-40 flex h-14 items-center border-b border-border bg-white px-3 sm:h-[4.25rem] sm:px-6 dark:bg-card',
        hasSidebar && 'shrink-0 border-b-0 px-1.5 print:hidden',
        className,
      )}
    >
      <div className="flex h-full w-full min-w-0 items-center gap-2 sm:gap-4 lg:gap-8">
        {!hasSidebar && <HeaderBrand role={role} items={items} />}
        <TopNavLinks items={items} hasSidebar={hasSidebar} />
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
          {showBell && <NotificationBell onUnreadCountChange={onUnreadCountChange} />}
          <UserMenu className={hasSidebar ? undefined : 'hidden md:block'} compact={hasSidebar} />
        </div>
      </div>
    </header>
  )
}

function HeaderBrand({ role, items }) {
  const isDesktop = useIsDesktop()
  const sideItems = getSideNavItemsForRole(role)
  const drawerItems = useMemo(
    () => (isDesktop ? sideItems : mergeNav(items, sideItems)),
    [isDesktop, items, sideItems],
  )

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {(!isDesktop || sideItems.length > 0) && (
        <HeaderDrawer key={String(isDesktop)} items={drawerItems} showAccount={!isDesktop} />
      )}
      <BrandLogo size="sm" asLink={false} className="size-10 sm:size-12" />
    </div>
  )
}

function HeaderDrawer({ items, showAccount }) {
  const [open, setOpen] = useState(false)
  return <AppSideNav items={items} open={open} onOpenChange={setOpen} showAccount={showAccount} />
}
