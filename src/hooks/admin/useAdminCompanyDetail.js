import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'

// All-branches extras: GET /api/admin/dashboard/company?from=&to=
// Does nothing while a single branch is selected.
export function useAdminCompanyDetail({ enabled, from, to }) {
  const [version, setVersion] = useState(0)
  // `result.key` says which request the stored result belongs to, so a stale result is never shown.
  const [result, setResult] = useState({ key: null, data: null, error: null })

  const active = Boolean(enabled && from && to)
  const key = active ? `${from}|${to}|${version}` : null

  useEffect(() => {
    if (!key) return
    let cancelled = false
    apiClient.get(endpoints.admin.dashboardCompany, { from, to }).then((res) => {
      if (cancelled) return
      setResult(
        res.success
          ? { key, data: res.data, error: null }
          : { key, data: null, error: res.error || 'Failed to load dashboard details' },
      )
    })
    return () => {
      cancelled = true
    }
  }, [key, from, to])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const loading = active && result.key !== key

  return {
    data: active && result.key === key ? result.data : null,
    error: active && result.key === key ? result.error : null,
    loading,
    reload,
  }
}
