import { priceBreakdown } from './priceMath.js'
import { actualMarginAmount, actualMarginPercent } from './pricing.js'

const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

// Mirrors Admin Tax & Profit (finalPriceFromSelling): Final is derived from the
// stored selling_price, not purchase × (1 + profit%). profit% is display-only.
export function getPricingBreakdown(item) {
  const purchase = num(item?.purchasePrice)
  const selling = num(item?.sellingPrice)
  const profitPct = num(item?.profitPercent)
  // Match Admin (tax-profit.model.js): COALESCE(discount_percent, offer_percent, 0).
  const discountPct = num(item?.discountPercent ?? item?.offerPercent)
  const taxPct = num(item?.taxPercent)

  const { discounted, taxAmount, final, rounding } = priceBreakdown(selling, discountPct, taxPct)

  return {
    purchase: round2(purchase),
    profitPct,
    actualProfit: {
      amount: actualMarginAmount(purchase, discounted),
      percent: actualMarginPercent(purchase, discounted),
    },
    selling: round2(selling),
    discountPct,
    discounted,
    taxPct,
    taxAmount,
    final,
    rounding,
  }
}

export const formatMoney = (n) =>
  Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
// Admin rows use different field names and may include old, pre-discount margins.
export function resolveRowPricing(row) {
  const pricing = getPricingBreakdown({
    purchasePrice: row.baseCost,
    sellingPrice: row.sellingPrice,
    discountPercent: row.discountPercent,
    offerPercent: row.offerPercent,
    taxPercent: row.taxPct,
  })
  return {
    baseCost: pricing.purchase,
    sellingPrice: pricing.selling,
    discountPct: pricing.discountPct,
    taxPct: pricing.taxPct,
    finalPrice: row.finalPrice ?? pricing.final,
    profitAmount: pricing.actualProfit.amount,
    profitPercent: pricing.actualProfit.percent,
  }
}
