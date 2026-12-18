// Format a UUID as a prefixed display reference (UI only — not stored in DB).
export function referenceFromUuid(id, prefix = 'REF') {
  if (!id) return '—'
  const compact = String(id).replace(/-/g, '').slice(0, 8).toUpperCase()
  return `${prefix}-${compact}`
}

// Strip paste artifacts (ZWSP/BOM/odd dashes) so LV-… / BRN-… searches match.
export function normalizeSearchQuery(value) {
  return String(value || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

// Match UUID, compact hex, or UI display ref (e.g. LV-3C72E1AB / BRN-C5C490DB).
export function matchesDisplayRef(entityId, query, prefix) {
  const q = normalizeSearchQuery(query).toLowerCase()
  if (!q || !entityId) return false

  const id = String(entityId).toLowerCase()
  const compact = id.replace(/-/g, '')
  const display = referenceFromUuid(entityId, prefix).toLowerCase()
  const prefixRe = new RegExp(`^${String(prefix).toLowerCase()}[-_\\s]?`)
  const qHex = q.replace(prefixRe, '').replace(/-/g, '')

  if (id.includes(q) || display.includes(q) || compact.includes(q.replace(/-/g, ''))) {
    return true
  }
  // Pasted display ID or hex fragment (min 4 chars to avoid noise)
  return qHex.length >= 4 && compact.includes(qHex)
}

// IDs are issued by the backend (display_id) and only DISPLAYED here. When a record has none yet, show a dash, never an ID made up from the UUID.
const ISSUED_ID = /^[A-Z]{3}-[A-Z]{3}-\d{5}$/

export function getDisplayId(row) {
  return [row?.displayId, row?.display_id, row?.id].find((value) => ISSUED_ID.test(value)) ?? null
}

export function displayEntityRef(row) {
  return getDisplayId(row) ?? '—'
}

export const displaySupplierRef = displayEntityRef
export const displayStaffRef = displayEntityRef
export const displayBranchRef = displayEntityRef
export const displayDiscountRef = displayEntityRef

export function displayHardwareRef(row) {
  return row?.hardwareDisplayId ?? '—'
}

export function displayOrderRef(row = {}) {
  return getDisplayId(row) ?? '—'
}

// The invoice number (saleNumber) is a separate field; the Sale ID is the stored display_id.
export function displaySaleRef(row = {}) {
  return getDisplayId(row) ?? '—'
}

export function displayItemCode(row = {}) {
  return [row.productDisplayId, row.displayId, row.display_id, row.productId, row.itemId, row.id]
    .find((value) => /^[A-Z]{3}-ITM-\d{5}$/.test(value)) ?? '—'
}
