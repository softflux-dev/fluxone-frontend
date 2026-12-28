import { apiField, apiText } from '../apiFields.js'

export const PRODUCT_TYPES = {
  SINGLE: 'single',
  BUNDLE: 'bundle',
  VARIANT: 'variant',
}

export const PRODUCT_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  // @deprecated
  OPEN: 'active',
  // @deprecated
  CLOSE: 'inactive',
}

export const SCALE_OPTIONS = ['unit', 'kg', 'g', 'liter', 'ml', 'pack', 'box', 'dozen']

// Matches products.reorder_point DEFAULT 10 in schema.
export const DEFAULT_REORDER_POINT = 10

// Dynamic inventory stock indicator from live qty + product reorder point.
function getInventoryStockStatus(quantity, reorderPoint = DEFAULT_REORDER_POINT) {
  const qty = Number(quantity ?? 0)
  const point = Number(
    reorderPoint == null || reorderPoint === '' ? DEFAULT_REORDER_POINT : reorderPoint,
  )

  if (qty <= 0) {
    return {
      quantity: qty,
      key: 'out',
      label: 'Out of Stock',
      className: 'text-rose-700',
    }
  }
  if (qty <= point) {
    return {
      quantity: qty,
      key: 'low',
      label: 'Low Stock',
      className: 'text-amber-700',
    }
  }
  return {
    quantity: qty,
    key: 'in',
    label: 'In Stock',
    className: 'text-emerald-700',
  }
}

// e.g. "125 units — In Stock" (Scale unit field removed — always "units")
export function formatInventoryStock(quantity, reorderPoint) {
  const status = getInventoryStockStatus(quantity, reorderPoint)
  return {
    ...status,
    display: `${status.quantity} units — ${status.label}`,
  }
}

// Zod rejects empty strings on optional UUID fields.
// Use undefined so JSON.stringify / apiClient omit them.
function asOptionalUuid(value) {
  if (value == null || value === '') return undefined
  return String(value)
}

// Drop blanks so taxIds: [""] never hits the API.
function cleanUuidList(ids) {
  if (!Array.isArray(ids)) return []
  return ids.map((id) => asOptionalUuid(id)).filter(Boolean)
}

function productClassification(row) {
  return {
    categoryId: apiField(row, 'categoryId', 'category_id'),
    subcategoryId: apiField(row, 'subcategoryId', 'subcategory_id'),
    parentId: apiField(row, 'parentId', 'parent_id'),
    creationBatchId: apiField(row, 'creationBatchId', 'creation_batch_id'),
    variantLabel: apiField(row, 'variantLabel', 'variant_label'),
    dailyPriceChange: Boolean(row.dailyPriceChange ?? row.daily_price_change),
  }
}

function productPrices(row) {
  return {
    purchasePrice: Number(apiField(row, 'purchasePrice', 'purchase_price', 0)),
    sellingPrice: Number(apiField(row, 'sellingPrice', 'selling_price', 0)),
    profitPercent: Number(apiField(row, 'profitPercent', 'profit_percent', 0)),
    discountPercent: Number(apiField(row, 'discountPercent', 'discount_percent', 0)),
    offerId: apiField(row, 'offerId', 'offer_id'),
    offerName: apiField(row, 'offerName', 'offer_name', ''),
    offerPercent: Number(apiField(row, 'offerPercent', 'offer_percent', 0)),
    lastPurchasePrice: Number(apiField(row, 'lastPurchasePrice', 'last_purchase_price', 0)),
    lastSellingPrice: Number(apiField(row, 'lastSellingPrice', 'last_selling_price', 0)),
    lastPurchaseVendorName: apiField(row, 'lastPurchaseVendorName', 'last_purchase_vendor_name', ''),
    currentPurchaseVendorName:
      apiField(row, 'currentPurchaseVendorName', 'current_purchase_vendor_name', ''),
  }
}

function productTaxes(row) {
  return {
    taxPercent: Number(apiField(row, 'taxPercent', 'tax_percent', 0)),
    taxNames: Array.isArray(row.taxNames) ? row.taxNames : row.tax_names || [],
    taxIds: Array.isArray(row.taxIds) ? row.taxIds : row.tax_ids || [],
    finalPrice: Number(row.finalPrice ?? row.final_price ?? row.sellingPrice ?? 0),
  }
}

function productContents(row) {
  return {
    bundleItems: Array.isArray(row.bundleItems)
      ? row.bundleItems
      : Array.isArray(row.bundle_items)
        ? row.bundle_items
        : [],
    // Child SKUs from product detail (variant parents only)
    variants: Array.isArray(row.variants)
      ? row.variants.map((child) => ({
          ...mapProduct({
            ...child,
            categoryId:
              child.categoryId ??
              child.category_id ??
              row.categoryId ??
              row.category_id ??
              null,
            subcategoryId:
              child.subcategoryId ??
              child.subcategory_id ??
              row.subcategoryId ??
              row.subcategory_id ??
              null,
            variants: [],
          }),
          parts: Array.isArray(child.parts) ? child.parts : [],
        }))
      : [],
  }
}

export function mapProduct(row = {}) {
  return {
    id: row.id,
    name: row.name || '',
    displayId: apiField(row, 'display_id', 'displayId'),
    itemCode: apiText(row, 'itemCode', 'item_code'),
    barcode: row.barcode || '',
    type: row.type || PRODUCT_TYPES.SINGLE,
    scale: row.scale || 'unit',
    quantity: Number(row.quantity ?? 0),
    reorderPoint: Number(
      apiField(row, 'reorderPoint', 'reorder_point', DEFAULT_REORDER_POINT),
    ),
    status:
      row.status === PRODUCT_STATUS.INACTIVE || row.status === 'close'
        ? PRODUCT_STATUS.INACTIVE
        : PRODUCT_STATUS.ACTIVE,
    imageUrl: apiText(row, 'imageUrl', 'image_url', null),
    description: row.description || '',
    ...productClassification(row),
    ...productPrices(row),
    ...productTaxes(row),
    ...productContents(row),
  }
}

// Color: Purple · Size: M — from product_variant_options parts
export function formatVariantParts(parts = []) {
  const list = Array.isArray(parts) ? parts : []
  if (!list.length) return ''
  return list
    .map((part) => {
      const type = String(part.typeName || part.type_name || '').trim()
      const value = String(part.valueName || part.value_name || '').trim()
      if (!type && !value) return ''
      if (!type) return value
      if (!value) return type
      return `${type}: ${value}`
    })
    .filter(Boolean)
    .join(' · ')
}

function mapCategory(row = {}) {
  return {
    id: row.id,
    parentId: row.parentId ?? row.parent_id ?? null,
    name: row.name || '',
    imageUrl: row.imageUrl || row.image_url || null,
    isActive: row.isActive ?? row.is_active ?? true,
  }
}

function isCategoryActive(row) {
  return row?.isActive !== false
}

// Filter dropdowns — active parents/subcategories only (unless page loads inactive on purpose).
export function filterActiveCategories(rows = []) {
  return (rows || []).filter(isCategoryActive)
}

export function splitCategories(rows = []) {
  const list = rows.map(mapCategory)
  const parents = list.filter((row) => !row.parentId)
  const childrenByParent = new Map()
  for (const row of list) {
    if (!row.parentId) continue
    const bucket = childrenByParent.get(row.parentId) || []
    bucket.push(row)
    childrenByParent.set(row.parentId, bucket)
  }
  return { parents, childrenByParent, all: list }
}

// Empty / N/A display — match variant-parent catalog cells (`--`).
export const EMPTY_DASH = '--'

export function money(value) {
  if (value === null || value === undefined || value === '') return EMPTY_DASH
  const n = Math.trunc(Number(value))
  if (!Number.isFinite(n)) return EMPTY_DASH
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}

// Build JSON body or FormData when an image file is present.
function buildProductPayload(fields, { withConfirmed = true } = {}) {
  // Never send categoryId: "" — Zod uuid() → 422 Invalid uuid
  const categoryId = asOptionalUuid(fields.categoryId)
  const taxIds = cleanUuidList(fields.taxIds)
  // Include taxIds only when the caller set the key (incl. [] = explicit tax-exempt).
  // Omit entirely on create so the server applies tenants.default_tax_percent.
  const hasTaxIdsKey = Object.prototype.hasOwnProperty.call(fields, 'taxIds')
  const base = {
    name: String(fields.name || '').trim(),
    ...(categoryId ? { categoryId } : {}),
    subcategoryId: asOptionalUuid(fields.subcategoryId),
    type: fields.type || PRODUCT_TYPES.SINGLE,
    scale: fields.scale || 'unit',
    description: fields.description?.trim() || undefined,
    purchasePrice: Number(fields.purchasePrice ?? 0),
    sellingPrice: Number(fields.sellingPrice ?? 0),
    ...(hasTaxIdsKey ? { taxIds } : {}),
    // IM forms use buildImTaxPayload (Apply Default Tax). Custom % is Admin-only.
    ...(fields.taxPercent !== undefined &&
    fields.taxPercent !== null &&
    fields.taxPercent !== ''
      ? { taxPercent: Math.round(Number(fields.taxPercent) * 100) / 100 }
      : {}),
    // as per company code policy — omit from IM UI; Admin bulk / server default owns profit %
    ...(fields.profitPercent !== undefined &&
    fields.profitPercent !== null &&
    fields.profitPercent !== ''
      ? { profitPercent: Math.round(Number(fields.profitPercent)) }
      : {}),
    offerId: asOptionalUuid(fields.offerId),
    discountPercent:
      fields.discountPercent === '' || fields.discountPercent == null
        ? undefined
        : Number(fields.discountPercent),
    ...(fields.itemCode || fields.sku
      ? { itemCode: String(fields.itemCode || fields.sku).trim() }
      : {}),
    ...(fields.barcode ? { barcode: String(fields.barcode).trim() } : {}),
    ...(fields.reorderPoint !== undefined && fields.reorderPoint !== ''
      ? { reorderPoint: Number(fields.reorderPoint) }
      : {}),
    ...(fields.dailyPriceChange !== undefined
      ? { dailyPriceChange: Boolean(fields.dailyPriceChange) }
      : {}),
    ...(fields.status ? { status: fields.status } : {}),
    bundleItems: Array.isArray(fields.bundleItems)
      ? fields.bundleItems
          .map((row) => ({
            itemId: asOptionalUuid(row.itemId),
            quantity: Number(row.quantity),
          }))
          .filter((row) => row.itemId)
      : undefined,
    variants: Array.isArray(fields.variants) ? fields.variants : undefined,
    // Finished bundle count / opening stock
    ...(fields.type === PRODUCT_TYPES.BUNDLE ||
    fields.type === PRODUCT_TYPES.VARIANT ||
    fields.quantity != null
      ? {
          quantity:
            fields.quantity === '' || fields.quantity == null
              ? undefined
              : Number(fields.quantity),
        }
      : {}),
  }
  if (withConfirmed) base.confirmed = true

  if (fields.image instanceof File && fields.image.size > 0) {
    const form = new FormData()
    Object.entries(base).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return
      if (Array.isArray(value)) {
        // Multipart: send JSON string for arrays (server zod may fail — prefer JSON create then PATCH image)
        form.append(key, JSON.stringify(value))
      } else {
        form.append(key, String(value))
      }
    })
    form.append('image', fields.image)
    return form
  }

  return base
}

// PATCH body — always sends category/subcategory keys so null can clear subcategory_id.
function buildProductUpdatePayload(fields) {
  const categoryId = asOptionalUuid(fields.categoryId)
  const subcategoryRaw = fields.subcategoryId
  const subcategoryId =
    subcategoryRaw === null || subcategoryRaw === undefined || subcategoryRaw === ''
      ? null
      : String(subcategoryRaw)

  const hasTaxIdsKey = Object.prototype.hasOwnProperty.call(fields, 'taxIds')
  const base = {
    name: String(fields.name || '').trim(),
    ...(categoryId ? { categoryId } : {}),
    subcategoryId,
    // Omit type unless caller set it — defaulting to single broke variant PATCH
    ...(fields.type ? { type: fields.type } : {}),
    scale: fields.scale || 'unit',
    description: fields.description?.trim() || undefined,
    // Don't invent 0 prices when omitted (variant parents omit purchase/selling)
    ...(fields.purchasePrice !== undefined && fields.purchasePrice !== ''
      ? { purchasePrice: Number(fields.purchasePrice) }
      : {}),
    ...(fields.sellingPrice !== undefined && fields.sellingPrice !== ''
      ? { sellingPrice: Number(fields.sellingPrice) }
      : {}),
    // Only send taxIds when explicit (avoid wiping taxes on unrelated edits)
    ...(hasTaxIdsKey ? { taxIds: cleanUuidList(fields.taxIds) } : {}),
    ...(fields.taxPercent !== undefined &&
    fields.taxPercent !== null &&
    fields.taxPercent !== ''
      ? { taxPercent: Math.round(Number(fields.taxPercent) * 100) / 100 }
      : {}),
    ...(fields.profitPercent !== undefined &&
    fields.profitPercent !== null &&
    fields.profitPercent !== ''
      ? { profitPercent: Math.round(Number(fields.profitPercent)) }
      : {}),
    offerId: asOptionalUuid(fields.offerId),
    discountPercent:
      fields.discountPercent === '' || fields.discountPercent == null
        ? undefined
        : Number(fields.discountPercent),
    ...(fields.itemCode || fields.sku
      ? { itemCode: String(fields.itemCode || fields.sku).trim() }
      : {}),
    ...(fields.barcode ? { barcode: String(fields.barcode).trim() } : {}),
    ...(fields.reorderPoint !== undefined && fields.reorderPoint !== ''
      ? { reorderPoint: Number(fields.reorderPoint) }
      : {}),
    ...(fields.dailyPriceChange !== undefined
      ? { dailyPriceChange: Boolean(fields.dailyPriceChange) }
      : {}),
    ...(fields.status ? { status: fields.status } : {}),
    bundleItems: Array.isArray(fields.bundleItems)
      ? fields.bundleItems
          .map((row) => ({
            itemId: asOptionalUuid(row.itemId),
            quantity: Number(row.quantity),
          }))
          .filter((row) => row.itemId)
      : undefined,
    variants: Array.isArray(fields.variants) ? fields.variants : undefined,
    // Bundle finished qty only — singles/variants ignore quantity on update
    ...(fields.type === PRODUCT_TYPES.BUNDLE && fields.quantity != null
      ? {
          quantity:
            fields.quantity === '' || fields.quantity == null
              ? undefined
              : Number(fields.quantity),
        }
      : {}),
  }

  return base
}

// Prefer JSON create/update (arrays validate). If image present, follow with image-only PATCH.
export function splitProductWrite(fields, { withConfirmed = true } = {}) {
  const image = fields.image instanceof File && fields.image.size > 0 ? fields.image : null
  const json = withConfirmed
    ? buildProductPayload({ ...fields, image: null }, { withConfirmed })
    : buildProductUpdatePayload({ ...fields, image: null })
  return { json, image }
}

// @deprecated use productCsv.js — kept for older imports
export { productsToCsv, downloadTextFile } from '@/lib/products/productCsv'
