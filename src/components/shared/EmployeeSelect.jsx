import { EmployeeDisplay } from '@/components/shared/EmployeeDisplay'
import { SearchableSelect } from '@/components/shared/SearchableSelect'
import { employeeDisplayId } from '@/lib/employeeDisplay'

export function EmployeeSelect({ employees, ...props }) {
  return (
    <SearchableSelect
      {...props}
      searchPlaceholder="Search employee name or ID"
      options={employees.map((employee) => ({
        id: employee.id,
        label: `${employee.fullName} · ${employeeDisplayId(employee)}`,
        employee,
      }))}
      renderOption={({ employee }) => <EmployeeDisplay employee={employee} />}
    />
  )
}
