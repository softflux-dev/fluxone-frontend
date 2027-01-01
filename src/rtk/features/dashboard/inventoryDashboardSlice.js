import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { EMPTY_KPIS, normalizeKpis } from '@/lib/inventory/mapInventoryDashboard'

const initialState = {
  kpis: { ...EMPTY_KPIS },

  panels: {},

  loading: false,
  error: null,
  updatedAt: null,
}

// The only IM dashboard request. Every panel is filled from this one response.
async function loadDashboard() {
  const res = await apiClient.get(endpoints.dashboard.root)
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to load inventory dashboard')
  }

  return {
    panels: res.data.panels || {},
    kpis: normalizeKpis(res.data.kpis),
    updatedAt: res.data.generated_at,
  }
}

export const fetchInventoryDashboard = createAsyncThunk(
  'inventoryDashboard/fetch',
  async (_, { rejectWithValue }) => {
    try {
      return await loadDashboard()
    } catch (err) {
      return rejectWithValue(err.message)
    }
  },
  { condition: (_, { getState }) => !getState().inventoryDashboard.loading },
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
      state.error = null
      state.updatedAt = payload.updatedAt
    }
    builder
      .addCase("auth/logout/pending", () => initialState)
      .addCase("auth/logoutAll/pending", () => initialState)
      .addCase("auth/sessionExpired", () => initialState)
      .addCase("auth/login/fulfilled", () => initialState)
      .addCase(fetchInventoryDashboard.pending, (state, action) => {
        state.requestId = action.meta.requestId
        state.loading = true
        if (!action.meta.arg?.refresh) {
          state.panels = {}
          state.updatedAt = null
        }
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
