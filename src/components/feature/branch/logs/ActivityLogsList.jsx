import { EmployeeDisplay } from '@/components/shared/EmployeeDisplay'
import { ScrollText } from 'lucide-react'
import { TableRowsSkeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { DataCard, ResponsiveDataShell } from '@/components/shared/ResponsiveDataShell'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
} from '@/components/ui/table'
import {
  activityActionLabel,
  activitySourceLabel,
  formatActivityLine,
  formatActivityRelative,
} from '@/lib/branch/activityLogLabels'
import { formatAdminLogTimestamp } from '@/lib/admin/adminLogs'
import { DateTimeLines } from '@/components/shared/DateTimeLines'
import { roleDisplayName } from '@/lib/nav'
import { ACTIVITY_LOGS_PAGE_SIZE } from '@/hooks/branch/useActivityLogs'

function roleLabel(role) {
  if (!role || role === 'unknown') return '—'
  return roleDisplayName(role) || role
}

// Relative label when fresh; else date top / 12h AM/PM time bottom
function ActivityWhen({ value, className = '' }) {
  const relative = formatActivityRelative(value)
  if (relative) return <span className={className}>{relative}</span>
  return <DateTimeLines value={value} className={className} />
}

function LogMessage({ log, includeTime = true }) {
  const line = formatActivityLine(log)
  return (
    <p className="text-sm text-slate-800">
      <span className="font-medium">{line}</span>
      {includeTime ? <span className="text-slate-500"> at {formatAdminLogTimestamp(log.createdAt)}</span> : null}
    </p>
  )
}

function MetaBadges({ log }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="secondary" className="font-medium normal-case">
        {roleLabel(log.actorRole)}
      </Badge>
      <Badge variant="outline" className="font-medium normal-case text-slate-600">
        {activitySourceLabel(log.source)}
      </Badge>
      <span className="text-xs text-slate-400">{activityActionLabel(log.action)}</span>
    </div>
  )
}

export function ActivityLogsList({
  items,
  loading,
  error,
  pagination,
  onPageChange,
  onPageSizeChange,
}) {
  if (loading && items.length === 0) {
    return <TableRowsSkeleton rows={5} />
  }

  if (error && items.length === 0) {
    return (
      <EmptyState
        icon={ScrollText}
        title="Could not load logs"
        description={error}
        compact
      />
    )
  }

  if (!loading && items.length === 0) {
    return (
      <EmptyState
        icon={ScrollText}
        title="No activity yet"
        description="POS cashier actions and branch changes will show up here."
        compact
      />
    )
  }

  const page = pagination?.page || 1
  const pageCount = pagination?.pageCount || 1
  const total = pagination?.total ?? items.length
  const limit = pagination?.limit || ACTIVITY_LOGS_PAGE_SIZE

  return (
    <div className="space-y-1">
      {loading ? (
        <p className="mb-3 text-xs font-medium text-slate-400">Refreshing…</p>
      ) : null}

      <ResponsiveDataShell
        mobile={items.map((log) => (
          <DataCard key={log.id}>
            {log.employee && <EmployeeDisplay employee={log.employee} className="mb-2" />}
            <LogMessage log={log} />
            <div className="mt-2">
              <MetaBadges log={log} />
            </div>
            <p className="mt-2 text-xs text-slate-400" title={log.createdAt}>
              <ActivityWhen value={log.createdAt} />
            </p>
          </DataCard>
        ))}
        desktop={
          <Table className="min-w-[980px] table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead className="w-56 pl-8">Timestamp</TableHead>
                <TableHead className="w-[20%] pl-[3.625rem]">Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead className="w-[14%]">Role</TableHead>
                <TableHead className="w-[12%]">Source</TableHead>
                <TableHead className="w-[12%] pr-10 text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="pl-8 whitespace-nowrap text-sm text-slate-600">
                    {formatAdminLogTimestamp(log.createdAt)}
                  </TableCell>
                  <TableCell>
                    {log.employee ? <EmployeeDisplay employee={log.employee} /> : log.actorName || '—'}
                  </TableCell>
                  <TableCell className="whitespace-normal [overflow-wrap:anywhere]">
                    <p className="mb-1 text-sm font-semibold">{activityActionLabel(log.action)}</p>
                    <LogMessage log={log} includeTime={false} />
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-medium normal-case">
                      {roleLabel(log.actorRole)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-medium normal-case text-slate-600">
                      {activitySourceLabel(log.source)}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-10 text-right text-sm text-slate-600" title={log.createdAt}>
                    <ActivityWhen value={log.createdAt} className="items-end" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        }
      />

      <TablePagination
        page={page}
        pageCount={pageCount}
        totalItems={total}
        pageSize={limit}
        loading={loading}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </div>
  )
}
