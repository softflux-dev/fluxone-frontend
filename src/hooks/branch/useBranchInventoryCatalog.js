import { useCallback, useRef, useState } from 'react'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { CATEGORY_ACTIVE_QUERY } from '@/lib/products/productCatalogCache'
import { filterActiveCategories } from '@/lib/products/mapProduct'
import { TABLE_PAGE_SIZE } from '@/lib/tablePagination'

export function useBranchInventoryCatalog() {
  const [products, setProducts] = useState([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(TABLE_PAGE_SIZE)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(false)
  const fetchSeq = useRef(0)

  const fetchCategories = useCallback(async () => {
    const res = await apiClient.get(endpoints.products.categories, CATEGORY_ACTIVE_QUERY)
    if (res.success && res.data) {
      setCategories(filterActiveCategories(res.data || []))
    }
    return res
  }, [])

  const fetchInventory = useCallback(async (params = {}) => {
    const seq = ++fetchSeq.current
    setLoading(true)
    setError('')
    const res = await apiClient.get(endpoints.products.list, {
      ...params,
      status: 'active',
      page,
      limit: pageSize,
    })
    if (seq !== fetchSeq.current) return res

    if (res.success && res.data) {
      const items = res.data.items ?? res.data
      // The last page can disappear if products are deactivated between requests.
      if (page > 1 && items.length === 0) {
        setPage(1)
        return res
      }
      setProducts(items)
      setTotal(res.data.pagination?.total ?? items.length)
    } else {
      setError(res.error || 'Unable to load stock products')
    }
    setLoading(false)
    return res
  }, [page, pageSize])

  return {
    products,
    page,
    setPage,
    pageSize,
    setPageSize: (size) => {
      setPageSize(size)
      setPage(1)
    },
    total,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    error,
    categories,
    loading,
    fetchInventory,
    fetchCategories,
  }
}
