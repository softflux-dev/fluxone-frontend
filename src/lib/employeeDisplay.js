export function employeeDisplayId(employee) {
  const id = employee?.staffId || employee?.id
  return employee?.employeeId || employee?.displayId || employee?.display_id ||
    (id ? `STF-${String(id).replace(/-/g, '').toUpperCase()}` : '—')
}

export function matchesEmployee(employee, query) {
  const value = query.trim().toLowerCase()
  return !value || [
    employee?.fullName,
    employee && employeeDisplayId(employee),
  ].some((text) => text?.toLowerCase().includes(value))
}

export function sortEmployees(rows, sort, getEmployee = (row) => row) {
  if (!sort) return rows
  const field = sort.field === 'name' ? 'fullName' : 'designation'
  const direction = sort.direction === 'desc' ? -1 : 1
  return [...rows].sort((left, right) =>
    direction * (getEmployee(left)?.[field] || '').localeCompare(getEmployee(right)?.[field] || ''),
  )
}
