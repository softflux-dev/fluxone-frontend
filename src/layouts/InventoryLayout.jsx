import { Outlet } from 'react-router-dom'
import { ModuleShell } from '@/layouts/ModuleShell'

export function InventoryLayout() {
  return (
    <ModuleShell>
      <Outlet />
    </ModuleShell>
  )
}
