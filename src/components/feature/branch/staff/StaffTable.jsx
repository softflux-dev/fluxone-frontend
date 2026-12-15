import { Clock, Mail, Users } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import { EntityStatusToggle, isEntityActive } from '@/components/shared/EntityStatusToggle'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { EmployeeDisplay, EmployeeTableHeaders } from '@/components/shared/EmployeeDisplay'
import { RowActionButtons } from '@/components/shared/ActionIconButton'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
  TableActionsHead,
  TableActionsCell,
  TablePagination,
} from '@/components/ui/table'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { displayStaffRef } from '@/lib/formatDisplayId'
import { formatClockTime, formatDateTimeParts } from '@/lib/formatDateTime'
import { formatWorkingDaysShort } from '@/lib/validation/branchForms'
import { AssignedHardwareCell } from './AssignedHardwareCell'

function JoiningDate({ value, showLabel = false }) {
  const { date, time } = formatDateTimeParts(value)

  return (
    <span className="inline-flex flex-col">
      <span>{showLabel && 'Joined '}{date}</span>
      {time !== '—' && <span className="text-xs text-muted-foreground">{time}</span>}
    </span>
  )
}

function formatTime(value) {
  return formatClockTime(value) || '—'
}

function designationLabel(row) {
  if (row?.designation) return row.designation
  if (row?.role === 'inventory_manager') return 'Inventory Manager'
  if (row?.role === 'cashier') return 'Cashier'
  if (row?.role === 'website_manager') return 'Website Manager'
  if (row?.role === 'production_staff') return 'Production Staff'
  if (row?.role === 'delivery_staff') return 'Delivery Staff'
  return '—'
}

function ScheduleBlock({ row }) {
  return (
    <span className="flex items-start gap-1.5">
      <Clock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span>
        <span className="whitespace-nowrap">
          {formatTime(row.scheduleStart)} – {formatTime(row.scheduleEnd)}
        </span>
        {(row.scheduleBreakStart || row.scheduleBreakEnd) && (
          <span className="mt-0.5 block text-muted-foreground">
            Break {formatTime(row.scheduleBreakStart)}
            {row.scheduleBreakEnd ? ` – ${formatTime(row.scheduleBreakEnd)}` : ''}
          </span>
        )}
        {Array.isArray(row.workingDays) && row.workingDays.length > 0 && (
          <span className="mt-0.5 block text-muted-foreground">{formatWorkingDaysShort(row.workingDays)}</span>
        )}
      </span>
    </span>
  )
}

function RoleContact({ row }) {
  return (
    <div className="min-w-0">
      <p className="text-sm font-medium text-foreground">{designationLabel(row)}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Mail className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate" title={row.email}>{row.email || '—'}</span>
      </p>
    </div>
  )
}

// Status actions — Ban / Unlock; labels match Active / Inactive filter + badge
function StaffRowActions({ row, onEdit, onDelete, onBlock, onUnblock, statusLoading }) {
  const active = isEntityActive(row.status)
  return (
    <RowActionButtons
      onEdit={() => onEdit?.(row)}
      onBlock={() => onBlock?.(row)}
      onUnblock={() => onUnblock?.(row)}
      isActive={active}
      onDelete={() => onDelete?.(row)}
      editLabel={`Edit ${row.fullName || 'staff'}`}
      blockLabel={`Set ${row.fullName || 'staff'} inactive`}
      unblockLabel={`Set ${row.fullName || 'staff'} active`}
      deleteLabel={`Delete ${row.fullName || 'staff'}`}
      disabled={statusLoading}
    />
  )
}

// Active / Inactive capsule — matches Status filter; Ban/Unlock in Actions
function StaffStatusBadge({ row, loading }) {
  return (
    <EntityStatusToggle
      status={row.status}
      loading={loading}
      interactive={false}
      activeLabel="Active"
      inactiveLabel="Inactive"
      inactiveTone="danger"
    />
  )
}

export function StaffTable({
  items = [],
  loading = false,
  pagination,
  onPageChange,
  onPageSizeChange,
  onEdit,
  onDelete,
  onBlock,
  onUnblock,
  sort,
  onSort,
  statusUpdatingId = null,
  className,
}) {
  const list = Array.isArray(items) ? items : []
  const isEmpty = !loading && list.length === 0
  const page = pagination?.page || 1
  const pageCount = pagination?.pageCount || 1
  const pageSize = pagination?.limit || 8
  const totalItems = pagination?.total ?? list.length

  // Standard pagination below the table (tc-Resources-02q)
  const paginationBar =
    !loading && totalItems > 0 ? (
      <TablePagination
        page={page}
        pageCount={pageCount}
        totalItems={totalItems}
        pageSize={pageSize}
        loading={loading}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        alwaysShow
      />
    ) : null

  return (
    <SurfaceCard
      className={className}
      title="Team roster"
      description="Branch staff roles for this location"
    >

      {loading ? (
        <TableRowsSkeleton rows={5} />
      ) : isEmpty ? (
        <EmptyState
          icon={Users}
          title="No staff available"
          description="Add an Inventory Manager or Cashier to get started."
          compact
        />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {list.map((row) => {
              const staffId = displayStaffRef(row)
              return (
                <article
                  key={row.id || staffId}
                  className="rounded-xl border border-border bg-slate-50/60 px-3 py-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <EmployeeDisplay employee={row} variant="identity" showInactiveBadge={false} />
                        <StaffStatusBadge
                          row={row}
                          loading={statusUpdatingId === row.id}
                        />
                      </div>
                      <div className="mt-2 space-y-1 text-xs text-slate-500">
                        <RoleContact row={row} />
                        <p><JoiningDate value={row.joiningDate || row.createdAt} showLabel /></p>
                        <p className="text-slate-600">
                          <ScheduleBlock row={row} />
                        </p>
                        <div className="pt-1">
                          <AssignedHardwareCell row={row} />
                        </div>
                      </div>
                      <div className="mt-3 flex justify-end">
                        <StaffRowActions
                          row={row}
                          onEdit={onEdit}
                          onDelete={onDelete}
                          onBlock={onBlock}
                          onUnblock={onUnblock}
                          statusLoading={statusUpdatingId === row.id}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <Table scroll={false} className="min-w-[56rem] text-left text-sm">
              <TableHeader>
                <TableRow className="text-xs tracking-wide text-slate-500 uppercase">
                  <EmployeeTableHeaders
                    className="px-2 py-2.5 font-medium"
                    designationLabel="Role & Contact"
                    sort={sort}
                    onSort={onSort}
                  />
                  <TableHead className="px-2 py-2.5 font-medium">Joining Date/Time</TableHead>
                  <TableHead className="px-2 py-2.5 font-medium">Work Schedule</TableHead>
                  <TableHead className="px-2 py-2.5 font-medium">Assigned Hardware</TableHead>
                  <TableHead className="px-2 py-2.5 font-medium">Status</TableHead>
                  <TableActionsHead className="px-2 py-2.5 font-medium" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((row) => {
                  const staffId = displayStaffRef(row)
                  return (
                    <TableRow key={row.id || staffId} className="hover:bg-slate-50/80">
                      <TableCell className="align-middle">
                        <EmployeeDisplay employee={row} variant="identity" showInactiveBadge={false} />
                      </TableCell>
                      <TableCell className="max-w-48 px-2 py-3 align-middle">
                        <RoleContact row={row} />
                      </TableCell>
                      <TableCell className="px-2 py-3 align-middle whitespace-nowrap text-slate-600">
                        <JoiningDate value={row.joiningDate || row.createdAt} />
                      </TableCell>
                      <TableCell className="px-2 py-3 align-middle text-xs text-slate-600">
                        <ScheduleBlock row={row} />
                      </TableCell>
                      <TableCell className="px-2 py-3 align-middle text-slate-600">
                        <AssignedHardwareCell row={row} />
                      </TableCell>
                      <TableCell className="px-2 py-3 align-middle">
                        <StaffStatusBadge
                          row={row}
                          loading={statusUpdatingId === row.id}
                        />
                      </TableCell>
                      <TableActionsCell>
                        <StaffRowActions
                          row={row}
                          onEdit={onEdit}
                          onDelete={onDelete}
                          onBlock={onBlock}
                          onUnblock={onUnblock}
                          statusLoading={statusUpdatingId === row.id}
                        />
                      </TableActionsCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      {paginationBar}
    </SurfaceCard>
  )
}
