// Inventory Dashboard Slice — one call to GET /api/inventory/dashboard (KPIs, alerts, stock graph)
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import {
  EMPTY_KPIS,
  normalizeAlertsPayload,
  normalizeKpis,
  normalizeStockGraphRows,
} from '@/lib/inventory/mapInventoryDashboard'

const initialState = {
  kpis: { ...EMPTY_KPIS },
  alerts: [],
  panels: {},
  stockGraphRows: [],
  loading: false,
  error: null,
  updatedAt: null,
}

// The only IM dashboard request. Every panel is filled from this one response.
async function loadDashboard(range) {
  const res = await apiClient.get(endpoints.dashboard.root, { allAlerts: '1', from: range?.from, to: range?.to })
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to load inventory dashboard')
  }
  const alerts = normalizeAlertsPayload(res.data.alerts)
  return {
    panels: res.data.panels || {},
    kpis: normalizeKpis(res.data.kpis),
    alerts: alerts.items,
    stockGraphRows: normalizeStockGraphRows(res.data.stockGraph),
  }
}

export const fetchInventoryDashboard = createAsyncThunk(
  'inventoryDashboard/fetch',
  async (range, { rejectWithValue }) => {
    try {
      return await loadDashboard(range)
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
  },
  extraReducers: (builder) => {
    const applyPayload = (state, payload) => {
      state.panels = payload.panels
      state.kpis = payload.kpis
      state.alerts = payload.alerts
      state.stockGraphRows = payload.stockGraphRows
      state.error = null
      state.updatedAt = new Date().toISOString()
    }
    builder
      .addCase(fetchInventoryDashboard.pending, (state, action) => {
        state.requestId = action.meta.requestId
        state.loading = true
        state.error = null
      })
      .addCase(fetchInventoryDashboard.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.loading = false
        applyPayload(state, action.payload)
      })
      .addCase(fetchInventoryDashboard.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.loading = false
        state.error = action.payload || action.error.message
      })
  },
})

export const { clearInventoryDashboardError } = inventoryDashboardSlice.actions
export default inventoryDashboardSlice.reducer
