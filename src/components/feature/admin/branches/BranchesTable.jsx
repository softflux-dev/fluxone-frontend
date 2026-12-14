import { EmployeeDisplay } from '@/components/shared/EmployeeDisplay'
import { EmptyState } from '@/components/shared/EmptyState'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  TablePagination,
} from '@/components/ui/table'
import { DataCard, ResponsiveDataShell } from '@/components/shared/ResponsiveDataShell'
import { displayBranchRef } from '@/lib/formatDisplayId'
import { formatWorkingDaysShort } from '@/lib/validation/branchForms'
import { Ban, Building2, CheckCircle, Mail, MapPin, Phone, Users } from 'lucide-react'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { BranchRowActions } from './BranchRowActions'
import { DEFAULT_BRANCH_IMAGE, formatHoursRange } from './branchUtils'

function ManagerContact({ manager }) {
  return (
    <div className="space-y-1 text-xs text-muted-foreground">
      <p className="flex items-start gap-1.5">
        <Mail aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
        <span className="sr-only">Email</span>
        <span className="min-w-0 break-all">{manager?.email || '—'}</span>
      </p>
      <p className="flex items-start gap-1.5">
        <Phone aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
        <span className="sr-only">Phone number</span>
        <span>{manager?.contact || '—'}</span>
      </p>
    </div>
  )
}

function BranchDetails({ branch }) {
  const hours = formatHoursRange(branch.openingTime, branch.closingTime)
  const days = formatWorkingDaysShort(branch.workingDays)

  return (
    <div className="space-y-1 text-xs text-muted-foreground">
      <p className="flex items-start gap-1">
        <MapPin aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
        <span className="sr-only">Location</span>
        <span className="line-clamp-2">{branch.location || '—'}</span>
      </p>
      <p className="font-medium">Hours {hours || '—'}</p>
      {days && <p>Days {days}</p>}
    </div>
  )
}

export function BranchesTable({
  loading,
  items,
  filteredBranches,
  pagedBranches,
  mutating,
  page,
  pageCount,
  total,
  pageSize,
  setPage,
  setPageSize,
  onEdit,
  onResetPassword,
  onToggleStatus,
  onDelete,
  // When set, empty state reflects search/filter — not “add a branch”
  searchQuery = '',
  statusFilter = 'all',
}) {
  const hasSearch = Boolean(String(searchQuery || '').trim())
  const hasStatusFilter = statusFilter && statusFilter !== 'all'
  const hasActiveFilters = hasSearch || hasStatusFilter

  return (
            <SurfaceCard
              title="List of branches"
              description="Registered branch network, branch manager assignments, locations & access statuses"
            >
              {loading && items.length === 0 ? (
                <TableRowsSkeleton rows={5} />
              ) : filteredBranches.length === 0 ? (
                // use reusable EmptyState — search hits vs empty catalog
                <EmptyState
                  icon={Building2}
                  title={
                    hasActiveFilters
                      ? 'No branches match your search'
                      : 'No branches yet'
                  }
                  description={
                    hasActiveFilters
                      ? 'Try a different name, ID, or clear the status filter.'
                      : 'Add a branch to start the SoftFlux upward flow.'
                  }
                  compact
                />
              ) : (
                <ResponsiveDataShell
                  mobile={pagedBranches.map((b) => {
                    const isOpen = b.status === 'open'
                    const imageSrc = b.image || DEFAULT_BRANCH_IMAGE
                    return (
                      <DataCard key={b.id}>
                        <div className="flex items-start gap-3">
                          <img
                            src={imageSrc}
                            alt={b.name}
                            className="size-12 shrink-0 rounded-md border border-slate-200 object-cover shadow-2xs"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-foreground">{b.name}</p>
                                {/* Human-readable ID; title shows full UUID on hover */}
                                <p
                                  title={b.id || undefined}
                                  className="mt-0.5 font-mono text-[11px] font-semibold text-primary"
                                >
                                  {displayBranchRef(b)}
                                </p>
                              </div>
                              <Badge
                                variant="outline"
                                className={
                                  isOpen
                                    ? 'shrink-0 bg-emerald-50 text-emerald-700 border-emerald-200 font-bold'
                                    : 'shrink-0 bg-rose-50 text-rose-700 border-rose-200 font-bold'
                                }
                              >
                                {isOpen ? (
                                  <CheckCircle className="mr-1 size-3 text-emerald-600" />
                                ) : (
                                  <Ban className="mr-1 size-3 text-rose-600" />
                                )}
                                {isOpen ? 'Open' : 'Blocked'}
                              </Badge>
                            </div>
                            <div className="mt-3 space-y-1">
                              <p className="text-xs font-semibold">Manager</p>
                              <EmployeeDisplay employee={b.manager?.employee} variant="identity" />
                            </div>
                            <div className="mt-3 space-y-1">
                              <p className="text-xs font-semibold">Manager contact details</p>
                              <ManagerContact manager={b.manager} />
                            </div>
                            <div className="mt-3 space-y-1">
                              <p className="text-xs font-semibold">Branch details</p>
                              <BranchDetails branch={b} />
                            </div>
                            <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                              <Users className="size-3.5 text-slate-400" />
                              Branch Staff:{' '}
                              <span className="font-bold text-purple-900">
                                {Number(b.totalStaff) || 0}
                              </span>
                            </p>
                            <div className="mt-3 flex justify-end">
                              <BranchRowActions
                                branch={b}
                                mutating={mutating}
                                onEdit={onEdit}
                                onResetPassword={onResetPassword}
                                onToggleStatus={onToggleStatus}
                                onDelete={onDelete}
                              />
                            </div>
                          </div>
                        </div>
                      </DataCard>
                    )
                  })}
                  desktop={
                    <Table className="min-w-[42rem] w-full text-left text-sm sm:min-w-[52rem]">
                      <TableHeader>
                        <TableRow className="text-xs text-slate-500 uppercase">
                          <TableHead className="px-2 py-3 font-medium whitespace-nowrap sm:px-3 min-w-[10rem]">Branch</TableHead>
                          <TableHead className="px-2 py-3 font-medium whitespace-nowrap sm:px-3 min-w-[12rem]">
                            Manager
                          </TableHead>
                          <TableHead className="px-2 py-3 font-medium whitespace-nowrap sm:px-3">
                            Manager contact details
                          </TableHead>
                          <TableHead className="px-2 py-3 font-medium whitespace-nowrap sm:px-3 min-w-[9rem]">
                            Branch details
                          </TableHead>
                          <TableHead className="px-2 py-3 font-medium whitespace-nowrap sm:px-3">
                            Branch Staff
                          </TableHead>
                          <TableHead className="px-2 py-3 font-medium whitespace-nowrap sm:px-3">Status</TableHead>
                          <TableHead className="sticky right-0 z-[1] bg-slate-200/80 dark:bg-muted px-2 py-3 font-medium whitespace-nowrap sm:px-3">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pagedBranches.map((b) => {
                          const isOpen = b.status === 'open'
                          const imageSrc = b.image || DEFAULT_BRANCH_IMAGE
                          return (
                            <TableRow key={b.id} className="group">
                              <TableCell className="px-2 py-3 sm:px-3">
                                <div className="flex items-center gap-2">
                                  <img
                                    src={imageSrc}
                                    alt={b.name}
                                    className="size-11 shrink-0 rounded-md border border-slate-200 object-cover shadow-2xs"
                                  />
                                  <div>
                                    <p className="text-sm font-bold text-foreground">{b.name}</p>
                                    <p title={b.id || undefined} className="select-all whitespace-nowrap font-mono text-xs font-semibold text-primary">
                                      {displayBranchRef(b)}
                                    </p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="px-2 py-3 sm:px-3">
                                <EmployeeDisplay employee={b.manager?.employee} variant="identity" />
                              </TableCell>
                              <TableCell className="px-2 py-3 sm:px-3">
                                <ManagerContact manager={b.manager} />
                              </TableCell>
                              <TableCell className="px-2 py-3 sm:px-3">
                                <BranchDetails branch={b} />
                              </TableCell>
                              <TableCell className="px-2 py-3 whitespace-nowrap sm:px-3">
                                <span className="inline-flex items-center gap-1.5 rounded-lg border border-purple-100 bg-purple-50/80 px-2 py-1 text-xs font-bold text-purple-900">
                                  <Users className="size-3.5 text-purple-600" />
                                  {Number(b.totalStaff) || 0}
                                </span>
                              </TableCell>
                              <TableCell className="px-2 py-3 whitespace-nowrap sm:px-3">
                                <Badge
                                  variant="outline"
                                  className={
                                    isOpen
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 font-bold whitespace-nowrap'
                                      : 'bg-rose-50 text-rose-700 border-rose-200 font-bold whitespace-nowrap'
                                  }
                                >
                                  {isOpen ? (
                                    <CheckCircle className="mr-1 size-3 text-emerald-600" />
                                  ) : (
                                    <Ban className="mr-1 size-3 text-rose-600" />
                                  )}
                                  {isOpen ? 'Open' : 'Blocked'}
                                </Badge>
                              </TableCell>
                              <TableCell className="sticky right-0 z-[1] bg-card px-1.5 py-3 whitespace-nowrap sm:px-3 group-hover:bg-muted">
                                <BranchRowActions
                                  branch={b}
                                  mutating={mutating}
                                  onEdit={onEdit}
                                  onResetPassword={onResetPassword}
                                  onToggleStatus={onToggleStatus}
                                  onDelete={onDelete}
                                />
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  }
                />
              )}

              <TablePagination
                page={page}
                pageCount={pageCount}
                totalItems={total}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </SurfaceCard>
  )
}
