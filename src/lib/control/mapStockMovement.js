import { apiField, apiText } from '../apiFields.js'

export const MOVEMENT_TYPES = {
  IN: 'in',
  OUT: 'out',
  ADJUSTMENT: 'adjustment',
  DAMAGED: 'damaged',
  EXPIRED: 'expired',
  TRANSFER: 'transfer',
  OTHER: 'other',
}

export const DAMAGED_LOCATIONS = [
  { value: 'traveling', label: 'Traveling' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'item_transfer', label: 'Item transfer' },
  { value: 'other', label: 'Other' },
]

function movementProduct(row, productType) {
  return {
    productName: apiText(row, 'productName', 'product_name') || row.itemName || '',
    imageUrl: apiText(row, 'imageUrl', 'image_url', null),
    type: productType,
    displayId: apiField(row, 'productDisplayId', 'product_display_id'),
    itemCode: apiText(row, 'itemCode', 'item_code'),
    barcode: row.barcode || '',
    categoryName: apiText(row, 'categoryName', 'category_name'),
    subcategoryName: apiText(row, 'subcategoryName', 'subcategory_name'),
    companyName: apiText(row, 'companyName', 'company_name'),
  }
}

function movementSource(row) {
  return {
    supplierId: apiField(row, 'supplierId', 'supplier_id'),
    purchaseOrderId: apiField(row, 'purchaseOrderId', 'purchase_order_id'),
    saleDisplayId: row.saleDisplayId ?? null,
    damagedByUserId: apiField(row, 'damagedByUserId', 'damaged_by_user_id'),
    damagedByName: apiText(row, 'damagedByName', 'damaged_by_name'),
    damagedLocation: apiText(row, 'damagedLocation', 'damaged_location'),
    unitCost: row.unitCost != null ? Number(row.unitCost) : null,
    controlSource: apiText(row, 'controlSource', 'control_source', null),
  }
}

function movementTypes(row) {
  const movementCandidates = [
    row.movementType,
    row.movement_type,
    // Legacy mock rows used `type` for movement kind
    ['in', 'out', 'adjustment', 'damaged', 'expired', 'transfer', 'other'].includes(row.type)
      ? row.type
      : null,
  ]
  const productType =
    row.productType ||
    row.product_type ||
    (['single', 'bundle', 'variant'].includes(row.type) ? row.type : null) ||
    'single'

  return { movementType: movementCandidates.find(Boolean) || '', productType }
}

// Map inventory_ledger list rows from Control API into UI shape.
export function mapStockMovement(row = {}) {
  const { movementType, productType } = movementTypes(row)
  const reason = row.reason || ''

  return {
    id: row.id,
    productId: apiField(row, 'productId', 'product_id'),
    parentId: apiField(row, 'parentId', 'parent_id'),
    movementType,
    quantity: Number(row.quantity ?? 0),
    previousStock: row.previousStock ?? null,
    stockChange: row.stockChange ?? null,
    updatedStock: row.updatedStock ?? null,
    scale: row.scale || 'unit',
    variantLabel: apiText(row, 'variantLabel', 'variant_label'),
    reason,
    notes: row.notes || reason,
    createdAt: apiField(row, 'createdAt', 'created_at'),
    expiresAt: apiField(row, 'expiresAt', 'expires_at'),
    ...movementProduct(row, productType),
    ...movementSource(row),
  }
}
