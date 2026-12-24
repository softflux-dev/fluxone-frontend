import { Link } from 'react-router-dom'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { TableCell, TableHead } from '@/components/ui/table'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { employeeDisplayId } from '@/lib/employeeDisplay'
import { cn } from '@/lib/utils'

export function EmployeeDisplay({
  employee,
  variant = 'compact',
  nameHref,
  className,
  showBranchName = true,
  showInactiveBadge = true,
  children,
}) {
  const { role } = useAuthSession()
  if (!employee) return <span className="text-muted-foreground">—</span>

  const name = employee.fullName?.trim() || 'Employee'
  const nameParts = name.trim().split(/\s+/)
  const initials = (nameParts.length > 1
    ? nameParts[0][0] + nameParts.at(-1)[0]
    : nameParts[0].slice(0, 2)).toUpperCase()
  const removed = employee.removed === true
  const inactive = !removed && (employee.isActive === false ||
    ['inactive', 'blocked'].includes(employee.status))
  const displayName = removed ? `${name} (Removed)` : name
  const designation = employee.designation || '—'
  const showBranch = showBranchName && role === 'b2b_admin'
  const identityDetails = (
    <div className="min-w-0 max-w-56 text-left">
      <p className="truncate text-sm text-foreground" title={designation}>{designation}</p>
      {showBranch && (
        <p className="truncate text-xs text-muted-foreground" title={employee.branchName || undefined}>
          {employee.branchName || '—'}
        </p>
      )}
    </div>
  )

  if (variant === 'designation') return identityDetails

  return (
    <div className={cn('flex min-w-0 items-center gap-2.5 text-left', className)}>
      <UserAvatar
        name={name}
        initials={initials}
        imageUrl={employee.imageUrl}
        className={cn('size-8 rounded-full', inactive && 'grayscale opacity-60')}
      />
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1.5">
          {nameHref ? (
            <Link to={nameHref} title={displayName} className="max-w-56 truncate text-sm font-semibold text-foreground hover:underline">
              {displayName}
            </Link>
          ) : (
            <span title={displayName} className="max-w-56 truncate text-sm font-semibold text-foreground">
              {displayName}
            </span>
          )}
          {inactive && showInactiveBadge && (
            <span className="shrink-0 rounded border px-1 text-[10px] text-muted-foreground">Inactive</span>
          )}
        </div>
        <p className="whitespace-nowrap font-mono text-xs font-semibold text-primary">{employeeDisplayId(employee)}</p>
        {variant === 'compact' && identityDetails}
        {children}
      </div>
    </div>
  )
}

export function EmployeeTableCells({ employee, nameHref }) {
  return (
    <>
      <TableCell className="align-middle">
        <EmployeeDisplay employee={employee} variant="identity" nameHref={nameHref} />
      </TableCell>
      <TableCell className="align-middle">
        <EmployeeDisplay employee={employee} variant="designation" />
      </TableCell>
    </>
  )
}

export function EmployeeTableHeaders({ sort, onSort, rowSpan, className, designationLabel = 'Designation' }) {
  function header(field, label) {
    const ascending = sort?.field === field && sort.direction === 'asc'
    const direction = ascending ? 'desc' : 'asc'
    const active = sort?.field === field
    return (
      <TableHead
        className={className}
        rowSpan={rowSpan}
        aria-sort={active ? (ascending ? 'ascending' : 'descending') : undefined}
      >
        {onSort ? (
          <button
            type="button"
            className="cursor-pointer [font:inherit] [text-transform:inherit] [letter-spacing:inherit]"
            onClick={() => onSort({ field, direction })}
          >
            {label}
          </button>
        ) : label}
      </TableHead>
    )
  }
  return <>{header('name', 'Employee')}{header('designation', designationLabel)}</>
}
