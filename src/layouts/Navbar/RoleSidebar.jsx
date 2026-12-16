import { Moon, Sun } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { useTheme } from '@/context/ThemeContext'
import { APP_NAME } from '@/lib/constants'
import { cn } from '@/lib/utils'

const iconClass = cn(
  'group relative flex h-11 w-full cursor-pointer items-center justify-center rounded-2xl sm:h-12',
  'text-muted-foreground transition-colors',
  'hover:rounded-r-none hover:bg-[#6d1b75] hover:text-white',
  'focus-visible:rounded-r-none focus-visible:bg-[#6d1b75] focus-visible:text-white',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
)

function SidebarIcon({ icon: Icon, label, unreadCount = 0 }) {
  return (
    <>
      <span className="relative" aria-hidden="true">
        <Icon className="size-5" strokeWidth={1.8} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-red-600 ring-2 ring-card" />
        )}
      </span>
      <span
        aria-hidden="true"
        className="invisible absolute inset-y-0 left-full z-10 flex items-center rounded-r-xl bg-[#6d1b75] pr-4 text-sm font-semibold whitespace-nowrap text-white shadow-lg group-hover:visible group-focus-visible:visible"
      >
        {label}
      </span>
    </>
  )
}

function SidebarLink({ item, unreadCount }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-label={unreadCount > 0 ? `${item.label}, ${unreadCount} unread` : item.label}
      className={({ isActive }) =>
        cn(
          iconClass,
          isActive && 'bg-accent text-primary shadow-[inset_3px_0_var(--color-primary)] hover:shadow-none focus-visible:shadow-none',
        )
      }
    >
      <SidebarIcon icon={item.icon} label={item.label} unreadCount={unreadCount} />
    </NavLink>
  )
}

export function RoleSidebar({ items, homeTo, toolsLabel, unreadCount }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const themeLabel = isDark ? 'Light mode' : 'Dark mode'
  const headingClass = 'mb-1.5 text-center text-[9px] font-semibold tracking-wider uppercase text-muted-foreground sm:text-[10px]'

  return (
    <aside className="z-30 w-14 shrink-0 bg-card print:hidden sm:w-[5.375rem]">
      <div className="px-1.5 pt-2.5 pb-4 sm:px-2.5 sm:pt-3 [@media(min-height:34rem)]:sticky [@media(min-height:34rem)]:top-0">
        <Link
          to={homeTo}
          aria-label={`${APP_NAME} dashboard`}
          className="flex flex-col items-center gap-1.5 rounded-xl pb-1 text-[10px] font-semibold whitespace-nowrap text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:text-xs"
        >
          <BrandLogo size="sm" asLink={false} className="rounded-xl bg-white sm:size-10" />
          <span>{APP_NAME}</span>
        </Link>
        <nav aria-label="Module sidebar" className="mt-4 space-y-4 sm:mt-5 sm:space-y-5">
          <section aria-label={toolsLabel}>
            <h2 className={headingClass}>{toolsLabel}</h2>
            <div className="space-y-1.5">
              {items.filter((item) => !item.account).map((item) => (
                <SidebarLink key={item.to} item={item} unreadCount={item.showUnread ? unreadCount : 0} />
              ))}
            </div>
          </section>
          <section aria-label="Account">
            <h2 className={headingClass}>Account</h2>
            <div className="space-y-1.5">
              {items.filter((item) => item.account).map((item) => (
                <SidebarLink key={item.to} item={item} />
              ))}
              <button type="button" aria-label={themeLabel} onClick={toggleTheme} className={iconClass}>
                <SidebarIcon icon={isDark ? Sun : Moon} label={themeLabel} />
              </button>
            </div>
          </section>
        </nav>
      </div>
    </aside>
  )
}
