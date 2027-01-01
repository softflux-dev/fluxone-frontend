export function StockAvailabilityNote({ skus, bundles, children }) {
  if (bundles == null) return children
  const total = Number(skus) + Number(bundles)
  return (
    <>
      <span className="block font-medium text-slate-700 dark:text-slate-200">
        {bundles.toLocaleString('en-US')} {bundles === 1 ? 'bundle' : 'bundles'} unavailable · {total.toLocaleString('en-US')} total {total === 1 ? 'item' : 'items'}
      </span>
      {children}
    </>
  )
}
