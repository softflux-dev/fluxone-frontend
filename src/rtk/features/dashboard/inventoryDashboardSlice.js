// Inventory Dashboard Slice — one call to GET /api/inventory/dashboard (KPIs, alert page, stock graph)
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import {
  EMPTY_KPIS,
  normalizeAlertsPayload,
  normalizeKpis,
  normalizeStockGraphRows,
} from '@/lib/inventory/mapInventoryDashboard'

export const ALERTS_PAGE_SIZE = 8

const initialState = {
  kpis: { ...EMPTY_KPIS },
  alerts: [],
  alertsPagination: { page: 1, limit: ALERTS_PAGE_SIZE, total: 0, pageCount: 1 },
  // Day-level ledger rows — pie filters via "Items by date"
  stockGraphRows: [],
  alertsPage: 1,
  alertsLimit: ALERTS_PAGE_SIZE,
  loading: false,
  alertsLoading: false,
  error: null,
  updatedAt: null,
}

// The only IM dashboard request. Every panel is filled from this one response.
async function loadDashboard({ page, limit }) {
  const res = await apiClient.get(endpoints.dashboard.root, { page, limit })
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to load inventory dashboard')
  }
  const alerts = normalizeAlertsPayload(res.data.alerts, { page, limit })
  return {
    kpis: normalizeKpis(res.data.kpis),
    alerts: alerts.items,
    alertsPagination: alerts.pagination,
    stockGraphRows: normalizeStockGraphRows(res.data.stockGraph),
    alertsPage: page,
    alertsLimit: limit,
  }
}

export const fetchInventoryDashboard = createAsyncThunk(
  'inventoryDashboard/fetch',
  async (_, { getState, rejectWithValue }) => {
    const { alertsPage, alertsLimit } = getState().inventoryDashboard
    try {
      return await loadDashboard({ page: alertsPage || 1, limit: alertsLimit || ALERTS_PAGE_SIZE })
    } catch (err) {
      return rejectWithValue(err.message)
    }
  },
)

export const fetchInventoryAlertsPage = createAsyncThunk(
  'inventoryDashboard/fetchAlertsPage',
  async (arg, { getState, rejectWithValue }) => {
    const state = getState().inventoryDashboard
    const isObj = arg != null && typeof arg === 'object'
    const page = Math.max(1, Number(isObj ? arg.page : arg) || 1)
    const limit = Math.max(1, Number(isObj && arg.limit != null ? arg.limit : state.alertsLimit) || ALERTS_PAGE_SIZE)
    try {
      return await loadDashboard({ page, limit })
    } catch (err) {
      return rejectWithValue(err.message)
    }
  },
)

const inventoryDashboardSlice = createSlice({
  name: 'inventoryDashboard',
  initialState,
  reducers: {
    clearInventoryDashboardError(state) {
      state.error = null
    },
    setAlertsLimit(state, action) {
      state.alertsLimit = Math.max(1, Number(action.payload) || ALERTS_PAGE_SIZE)
      state.alertsPage = 1
    },
  },
  extraReducers: (builder) => {
    const applyPayload = (state, payload) => {
      state.kpis = payload.kpis
      state.alerts = payload.alerts
      state.alertsPagination = payload.alertsPagination
      state.stockGraphRows = payload.stockGraphRows
      state.alertsPage = payload.alertsPage
      state.alertsLimit = payload.alertsLimit
      state.error = null
      state.updatedAt = new Date().toISOString()
    }

    builder
      .addCase(fetchInventoryDashboard.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(fetchInventoryDashboard.fulfilled, (state, action) => {
        state.loading = false
        applyPayload(state, action.payload)
      })
      .addCase(fetchInventoryDashboard.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload || action.error.message
      })
      .addCase(fetchInventoryAlertsPage.pending, (state, action) => {
        const arg = action.meta.arg
        const isObj = arg != null && typeof arg === 'object'
        state.alertsPage = Math.max(1, Number(isObj ? arg.page : arg) || 1)
        if (isObj && arg.limit != null) state.alertsLimit = Math.max(1, Number(arg.limit) || ALERTS_PAGE_SIZE)
        state.alertsLoading = true
      })
      .addCase(fetchInventoryAlertsPage.fulfilled, (state, action) => {
        state.alertsLoading = false
        applyPayload(state, action.payload)
      })
      .addCase(fetchInventoryAlertsPage.rejected, (state, action) => {
        state.alertsLoading = false
        state.error = action.payload || action.error.message
      })
  },
})

export const { clearInventoryDashboardError, setAlertsLimit } = inventoryDashboardSlice.actions
export default inventoryDashboardSlice.reducer
