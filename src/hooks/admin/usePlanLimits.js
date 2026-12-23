import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'

// Plan limits for the company: what is over, and which items are blocked (D29, D30).
export function usePlanLimits() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [mutating, setMutating] = useState(false)

  const load = useCallback(async () => {
    const result = await apiClient.get(endpoints.admin.planLimits.list)
    if (result.success) setData(result.data)
    setLoading(false)
    return result
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Blocking or unblocking one item. Unblocking is refused by the server when the plan has no room.
  const setBlocked = useCallback(async (type, id, blocked) => {
    setMutating(true)
    const result = await apiClient.patch(endpoints.admin.planLimits.item(type, id), { blocked })
    setMutating(false)
    if (result.success) setData(result.data)
    return result
  }, [])

  return { data, loading, mutating, reload: load, setBlocked }
}
