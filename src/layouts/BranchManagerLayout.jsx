import { Outlet } from 'react-router-dom'
import { ModuleShell } from '@/layouts/ModuleShell'

export function BranchManagerLayout() {
  return (
    <ModuleShell>
      <Outlet />
    </ModuleShell>
  )
}
