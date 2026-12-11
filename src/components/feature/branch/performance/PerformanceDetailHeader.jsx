import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmployeeDisplay } from '@/components/shared/EmployeeDisplay'

export function PerformanceDetailHeader({
  employee,
  backHref,
  onScore,
  canScore = true,
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <EmployeeDisplay employee={employee} />

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" asChild>
            <Link to={backHref}>
              <ArrowLeft className="size-4" />
              Back to roster
            </Link>
          </Button>
          {canScore ? (
            <Button type="button" variant="brand" onClick={onScore}>
              Score Employee
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export default PerformanceDetailHeader
