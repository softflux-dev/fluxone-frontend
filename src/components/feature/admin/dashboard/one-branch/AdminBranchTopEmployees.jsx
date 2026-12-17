import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { UserAvatar } from '@/components/shared/UserAvatar'

// Top 5 staff of this branch by performance score. "Rank in company" = position among all staff.
export function AdminBranchTopEmployees({ employees = [], description = 'By performance score at this branch', showBranch = false }) {
  return (
    <SurfaceCard title="Top 5 employees" description={description}>
      {!employees.length ? (
        <p className="py-6 text-center text-sm text-slate-500">No staff performance data for this branch yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-2 font-semibold">#</th>
                <th className="py-2 pr-2 font-semibold">Employee</th>
                {showBranch ? <th className="py-2 pr-2 font-semibold">Branch</th> : null}
                <th className="py-2 pr-2 text-right font-semibold">Rank in company</th>
                <th className="py-2 pr-2 text-right font-semibold">Revenue</th>
                <th className="py-2 text-right font-semibold">Score</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee, index) => (
                <tr key={employee.id} className="border-b border-slate-100">
                  <td className="py-2 pr-2 text-slate-500">{index + 1}</td>
                  <td className="py-2 pr-2">
                    <span className="flex items-center gap-2">
                      <UserAvatar name={employee.name} imageUrl={employee.imageUrl} className="size-8" />
                      <span>
                        <span className="block font-medium text-slate-800">{employee.name}</span>
                        {employee.designation ? (
                          <span className="block text-xs text-slate-500">{employee.designation}</span>
                        ) : null}
                      </span>
                    </span>
                  </td>
                  {showBranch ? (
                    <td className="py-2 pr-2">
                      <span className="rounded-full border border-slate-200 px-2 py-0.5 text-xs text-slate-700">{employee.branchName}</span>
                    </td>
                  ) : null}
                  <td className="py-2 pr-2 text-right">
                    {employee.companyRank} of {employee.companyTotal}
                  </td>
                  <td className="py-2 pr-2 text-right">{employee.revenue.toLocaleString('en-US')}</td>
                  <td className="py-2 text-right font-semibold">{employee.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SurfaceCard>
  )
}

export default AdminBranchTopEmployees
