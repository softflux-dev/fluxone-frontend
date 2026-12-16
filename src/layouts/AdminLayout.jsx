import { Outlet } from 'react-router-dom'
import { ModuleShell } from '@/layouts/ModuleShell'

export function AdminLayout() {
  return (
    <ModuleShell>
      <Outlet />
    </ModuleShell>
  )
}

export default AdminLayout
