import { useEffect } from 'react'
import { useAppDispatch, useAppSelector } from '@/rtk/hooks'
import { useClientPagination } from '@/hooks/shared/useClientPagination'
import { fetchInventoryDashboard } from '@/rtk/features/dashboard/inventoryDashboardSlice'

export function useInventoryDashboard(range) {
  const dispatch = useAppDispatch()
  const { kpis, panels, alerts, stockGraphRows, loading, error, updatedAt } =
    useAppSelector(state => state.inventoryDashboard)
  const { slice, page, pageSize, pageCount, total, setPage, setPageSize } = useClientPagination(alerts)

  useEffect(() => {
    void dispatch(fetchInventoryDashboard(range))
  }, [dispatch, range])

  return {
    kpis,
    panels,
    alerts: slice,
    alertsPagination: { page, limit: pageSize, pageCount, total },
    stockGraphRows,
    setAlertsPage: setPage,
    setAlertsPageSize: setPageSize,
    loading,
    error,
    updatedAt: updatedAt ? new Date(updatedAt) : null,
    reload: () => dispatch(fetchInventoryDashboard(range)),
  }
}
