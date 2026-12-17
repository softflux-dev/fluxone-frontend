import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'

// One-branch view data: GET /api/admin/dashboard/branch/:branchId?from=&to=
// Does nothing when no single branch is selected.
export function useAdminBranchDetail({ branchId, from, to }) {
  const [version, setVersion] = useState(0)
  // `result.key` says which request the stored result belongs to, so a stale result is never shown.
  const [result, setResult] = useState({ key: null, data: null, error: null })

  const enabled = Boolean(branchId && branchId !== 'all' && from && to)
  const key = enabled ? `${branchId}|${from}|${to}|${version}` : null

  useEffect(() => {
    if (!key) return
    let cancelled = false
    apiClient
      .get(endpoints.admin.dashboardBranch(branchId), { from, to })
      .then((res) => {
        if (cancelled) return
        setResult(
          res.success
            ? { key, data: res.data, error: null }
            : { key, data: null, error: res.error || 'Failed to load branch dashboard' },
        )
      })
    return () => {
      cancelled = true
    }
  }, [key, branchId, from, to])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const loading = enabled && result.key !== key

  return {
    data: enabled && result.key === key ? result.data : null,
    error: enabled && result.key === key ? result.error : null,
    loading,
    reload,
  }
}
