import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '@/rtk/hooks'
import { fetchInventoryDashboard } from '@/rtk/features/dashboard/inventoryDashboardSlice'

export function useInventoryDashboard() {
  const dispatch = useAppDispatch()
  const state = useAppSelector((s) => s.inventoryDashboard)
  useEffect(() => {
    void dispatch(fetchInventoryDashboard())
  }, [dispatch])
  return {
    ...state,
    reload: () => dispatch(fetchInventoryDashboard({ refresh: true })),
  }
}
