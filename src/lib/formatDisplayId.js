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

export function displayMovementRef(row = {}) {
  return row.id ? referenceFromUuid(row.id, 'STK') : '—'
}

export function getDisplayId(row) {
  return row?.displayId ?? row?.display_id ?? null
}

export function displayEntityRef(row, prefix, id = row?.id) {
  return getDisplayId(row) ?? referenceFromUuid(id, prefix)
}

export function displaySupplierRef(row = {}) {
  return displayEntityRef(row, 'SUP')
}

export function displayStaffRef(row = {}) {
  return displayEntityRef(row, 'STF', row.id || row.staffId)
}

export function displayBranchRef(row = {}) {
  return displayEntityRef(row, 'BRN', row?.id || row?.branchId)
}

export function displayDiscountRef(row = {}) {
  return displayEntityRef(row, 'OFF')
}

export function displayOrderRef(row = {}) {
  return getDisplayId(row) ?? (
    row.orderNumber ? String(row.orderNumber) : referenceFromUuid(row.id || row.orderId, 'PO')
  )
}

export function displaySaleRef(row = {}) {
  const displayId = getDisplayId(row)
  if (displayId) return displayId
  const num = row.saleNumber || row.sale_number
  if (num) {
    const s = String(num).trim()
    if (!s) return '—'
    return /^sal[-_]/i.test(s) ? s.toUpperCase().replace(/^sal[-_]/i, 'SAL-') : `SAL-${s}`
  }
  const id = row.id || row.saleId
  return id ? referenceFromUuid(id, 'SAL') : '—'
}

export function displayItemCode(row = {}) {
  const displayId = row.productDisplayId ?? getDisplayId(row)
  if (displayId) return displayId
  const code = row.itemCode || row.item_code
  if (code) return String(code)
  const id = row.productId || row.id
  return id ? referenceFromUuid(id, 'ITM') : '—'
}
