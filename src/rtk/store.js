// Redux store — Express → RTK slices → hooks → components
import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'
import { registerSessionListener } from '@/api/sessionSync'
import authReducer, { hydrateSession, sessionExpired } from '@/rtk/features/auth/authSlice'
import productsReducer, {
  createProduct, updateProduct, setProductStatus, deleteProduct, importProducts, fetchProducts,
} from '@/rtk/features/products/productsSlice'
import controlReducer from '@/rtk/features/control/controlSlice'
import inventoryDashboardReducer from '@/rtk/features/dashboard/inventoryDashboardSlice'
import suppliersReducer, {
  createSupplier, updateSupplier, setSupplierActive, deleteSupplier, fetchSuppliers,
} from '@/rtk/features/suppliers/suppliersSlice'
import ordersReducer, {
  generateOrder, updatePendingOrder, approveOrder, rejectOrder, recordOrderReceival, completeOrderReceival, fetchOrders,
} from '@/rtk/features/orders/ordersSlice'
import branchStaffReducer, {
  createStaff, updateStaff, setStaffStatus, deleteStaff, fetchBranchStaff,
} from '@/rtk/features/branch/branchStaffSlice'
import branchDashboardReducer from '@/rtk/features/branch/branchDashboardSlice'

const refresh = createListenerMiddleware()

// Coalesce successful writes per list. A screen or filter change may already
// have started the required read, in which case cancel the queued refetch.
function refreshList(key, fetchList, writes) {
  refresh.startListening({
    matcher: isAnyOf(fetchList.pending, ...writes.map(write => write.fulfilled)),
    effect: async (action, api) => {
      api.cancelActiveListeners()
      if (fetchList.pending.match(action)) return
      const session = api.getState().auth.token
      await api.delay(80)
      if (api.getState().auth.token !== session) return
      api.dispatch(fetchList(api.getState()[key].filters))
    },
  })
}

refreshList('products', fetchProducts, [createProduct, updateProduct, setProductStatus, deleteProduct, importProducts])
refreshList('suppliers', fetchSuppliers, [createSupplier, updateSupplier, setSupplierActive, deleteSupplier])
refreshList('orders', fetchOrders, [
  generateOrder, updatePendingOrder, approveOrder, rejectOrder, recordOrderReceival, completeOrderReceival,
])
refreshList('branchStaff', fetchBranchStaff, [createStaff, updateStaff, setStaffStatus, deleteStaff])

export const store = configureStore({
  middleware: getDefaultMiddleware => getDefaultMiddleware().prepend(refresh.middleware),
  reducer: {
    auth: authReducer,
    products: productsReducer,
    control: controlReducer,
    inventoryDashboard: inventoryDashboardReducer,
    suppliers: suppliersReducer,
    orders: ordersReducer,
    branchStaff: branchStaffReducer,
    branchDashboard: branchDashboardReducer,
  },
})

registerSessionListener((session, reason) => {
  store.dispatch(session ? hydrateSession(session) : sessionExpired(reason))
})
