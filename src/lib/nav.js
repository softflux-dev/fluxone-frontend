import {
  BadgePercent, Bell, CalendarDays, FileText, FolderOpen, List, Settings,
  ShoppingCart, Tags, Truck, UserRound,
} from 'lucide-react'
import { PATHS } from '@/router/paths'
import { ROLES } from '@/lib/constants'

// Primary links in the module header
const INVENTORY_NAV = [
  { to: PATHS.inventory.dashboard, label: 'Dashboard', end: true },
  { to: PATHS.inventory.reports, label: 'Reports', end: false },
  { to: PATHS.inventory.categories, label: 'Categories', end: false },
  { to: PATHS.inventory.products, label: 'Products', end: false },
  // { to: PATHS.inventory.bundles, label: 'Bundles', end: false },
  { to: PATHS.inventory.control, label: 'Control', end: false },
]

const BRANCH_NAV = [
  { to: PATHS.branch.dashboard, label: 'Dashboard', end: true },
  { to: PATHS.branch.staff, label: 'Staff Management', end: false },
  { to: PATHS.branch.sales, label: 'Sales Management', end: false },
  // Phase 2 — restore when Customer Management ships
  // { to: PATHS.branch.customer, label: 'Customer Management', end: false },
  { to: PATHS.branch.inventory, label: 'Inventory Monitoring', end: false },
]

const ADMIN_NAV = [
  { to: PATHS.admin.dashboard, label: 'Dashboard', end: false },
  { to: PATHS.admin.reports, label: 'Reports', end: false },
  { to: PATHS.admin.branches, label: 'Manage Branches', end: false },
  { to: PATHS.admin.invoices, label: 'Invoices', end: false },
  { to: PATHS.admin.taxProfit, label: 'Tax & Profit', end: false },
]

// Role-specific links in the shared sidebar
const ADMIN_SIDE_NAV = [
  { to: PATHS.admin.leaves, label: 'Leave Management', icon: CalendarDays },
  { to: PATHS.admin.notifications, label: 'Notifications', icon: Bell, showUnread: true },
  { to: PATHS.admin.company, label: 'Company & Policies', icon: FileText },
  { to: PATHS.admin.logs, label: 'Logs', icon: List },
  { to: PATHS.admin.profile, label: 'Profile', icon: UserRound, account: true },
  { to: PATHS.admin.settings, label: 'Settings', icon: Settings, account: true },
]

const INVENTORY_SIDE_NAV = [
  { to: PATHS.inventory.notifications, label: 'Notifications', icon: Bell, showUnread: true },
  { to: PATHS.inventory.suppliers, label: 'Suppliers', icon: Truck },
  { to: PATHS.inventory.orders, label: 'Orders', icon: ShoppingCart },
  { to: PATHS.inventory.pricingApprovals, label: 'Price Conflicts', icon: Tags },
  { to: PATHS.inventory.profile, label: 'Profile', icon: UserRound, account: true },
]

const BRANCH_SIDE_NAV = [
  { to: PATHS.branch.notifications, label: 'Notifications', icon: Bell, showUnread: true },
  { to: PATHS.branch.suppliers, label: 'Supplier Management', icon: Truck },
  { to: PATHS.branch.discounts, label: 'Discounts', icon: BadgePercent },
  { to: PATHS.branch.resources, label: 'Resources', icon: FolderOpen },
  { to: PATHS.branch.logs, label: 'Logs', icon: List },
  { to: PATHS.branch.profile, label: 'Profile', icon: UserRound, account: true },
]

const NAV_BY_ROLE = {
  [ROLES.BRANCH_MANAGER]: BRANCH_NAV,
  [ROLES.INVENTORY_MANAGER]: INVENTORY_NAV,
  [ROLES.B2B_ADMIN]: ADMIN_NAV,
  // Phase 2: logo + profile + logout only (no module links yet)
  [ROLES.PRODUCTION_STAFF]: [],
  [ROLES.DELIVERY_STAFF]: [],
}

const SIDE_NAV_BY_ROLE = {
  [ROLES.B2B_ADMIN]: ADMIN_SIDE_NAV,
  [ROLES.INVENTORY_MANAGER]: INVENTORY_SIDE_NAV,
  [ROLES.BRANCH_MANAGER]: BRANCH_SIDE_NAV,
}

export function getNavItemsForRole(role) {
  return NAV_BY_ROLE[role] || []
}

export function getSideNavItemsForRole(role) {
  return SIDE_NAV_BY_ROLE[role] || []
}

export function roleDisplayName(role) {
  if (role === ROLES.BRANCH_MANAGER) return 'Branch Manager'
  if (role === ROLES.INVENTORY_MANAGER) return 'Inventory Manager'
  if (role === ROLES.B2B_ADMIN) return 'B2B Admin'
  if (role === ROLES.CASHIER) return 'Cashier'
  if (role === ROLES.PRODUCTION_STAFF) return 'Production Staff'
  if (role === ROLES.DELIVERY_STAFF) return 'Delivery Staff'
  return role || 'User'
}

export function getInitials(name = '', email = '') {
  const source = (name || email || 'U').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}
