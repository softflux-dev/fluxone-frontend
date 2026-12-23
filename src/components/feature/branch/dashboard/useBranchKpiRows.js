import {
  Calculator,
  CircleDollarSign,
  Receipt,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react'
import { useCurrency } from '@/hooks/shared/useCurrency'
import { formatMoneyExact } from '@/lib/currency'

// The dashboard API uses totalSales for net sales and grossSales for pre-return sales.
const KPI_META = [
  { key: 'grossSales', label: 'Total Sales', icon: ShoppingCart, money: true },
  {
    key: 'totalSales',
    label: 'Net Sales',
    icon: CircleDollarSign,
    money: true,
  },
  {
    key: 'profit',
    label: 'Profit',
    icon: TrendingUp,
    money: true,
  },
  {
    key: 'saleCount',
    label: 'Transactions',
    icon: Receipt,
    money: false,
  },
  { key: 'totalReturns', label: 'Total Returns', icon: RotateCcw, money: true },
  { key: 'averageSaleValue', label: 'Average Sale Value', icon: Calculator, money: true },
]

export function useBranchKpiRows(kpis = {}) {
  const { format, currency } = useCurrency()
  const values = {
    ...kpis,
    averageSaleValue: kpis.saleCount > 0 ? kpis.grossSales / kpis.saleCount : 0,
  }

  return KPI_META.map(meta => {
    const value = values[meta.key]
    const money = meta.key === 'averageSaleValue' && !Number.isInteger(value)
      ? formatMoneyExact
      : format
    const display = meta.money ? money(value, currency) : Number(value || 0).toLocaleString()
    return { ...meta, value, display }
  })
}
