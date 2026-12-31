// The licence badge (Flow 8.1): licence name, company, licence ID, issue date, and the product name and logo when set.
// Shown on the Company Admin plan card.
export function LicenceBadge({ license }) {
  const fmt = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
  const logo = license.logoUrl
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      {logo ? (
        <img src={logo} alt={license.productName ? `${license.productName} logo` : 'Licence logo'} className="size-12 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1" />
      ) : (
        <div aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-500">
          {(license.productName || license.name || 'L').trim().charAt(0).toUpperCase()}
        </div>
      )}
      <dl className="grid min-w-0 flex-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        <div className="min-w-0"><dt className="text-xs text-slate-500">Licence</dt><dd className="truncate font-semibold">{license.name}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-slate-500">Company</dt><dd className="truncate font-semibold">{license.companyName || '—'}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-slate-500">Licence ID</dt><dd className="font-mono text-xs font-semibold">{license.licenceId}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-slate-500">Issue date</dt><dd className="font-semibold">{fmt(license.issueDate)}</dd></div>
        {license.productName ? <div className="min-w-0 sm:col-span-2"><dt className="text-xs text-slate-500">Product</dt><dd className="truncate font-semibold">{license.productName}</dd></div> : null}
      </dl>
    </div>
  )
}
