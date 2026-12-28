import { useEffect, useState } from 'react'
import { ArrowDownNarrowWide, ArrowUpWideNarrow, ChevronDown, Eye, EyeOff } from 'lucide-react'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { mapProduct, PRODUCT_TYPES } from '@/lib/products/mapProduct'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const titles = {
  baseline: 'Tracking started',
  created: 'Tracking started',
  updated: 'Updated',
  deleted: 'Deleted',
}

const historyTime = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit', minute: '2-digit', hour12: true,
})

function formatTimestamp(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.toLocaleDateString('en-GB')} · ${historyTime.format(date)}`
}

function label(key) {
  if (key === 'reorder_point') return 'Threshold'
  return key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())
}

function valueText(value) {
  if (value == null || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(valueText).join(' · ')
  if (typeof value === 'object') {
    if (value.type_name) return `${value.type_name}: ${value.value_name}`
    if (value.item_id) return `${value.item_id} × ${value.quantity}`
    if (value.name) return `${value.name} (${value.rate}%)`
    return JSON.stringify(value)
  }
  return String(value)
}

function InitialData({ snapshot, Pricing }) {
  const row = mapProduct(snapshot)
  return (
    <div className="space-y-4 border-t pt-3">
      <dl className="grid grid-cols-2 gap-3 text-xs">
        {['barcode', 'status', 'category', 'subcategory', 'quantity', 'reorder_point'].map(key =>
          snapshot[key] != null && (
            <div key={key} className="break-words">
              <dt className="text-slate-500">{label(key)}</dt>
              <dd className="mt-1 font-semibold">{valueText(snapshot[key])}</dd>
            </div>
          )
        )}
      </dl>
      <Pricing row={row} priceCurrency={snapshot.price_currency} />
    </div>
  )
}

function EntryDetails({ entry, Pricing, row }) {
  const { event, snapshot, previous } = entry
  const initial = event === 'created' || event === 'baseline'
  const changes = previous ? Object.keys(snapshot).filter(key =>
    !key.endsWith('_at') && JSON.stringify(snapshot[key]) !== JSON.stringify(previous[key])
  ) : []
  if (changes.includes('selling_price')) {
    changes.splice(changes.indexOf('selling_price'), 1)
    changes.unshift('selling_price')
  }
  return (
    <div className="space-y-3 border-t border-slate-100 pt-3">
      {event === 'baseline' && (
        <p className="text-xs text-slate-500">
          Created {formatTimestamp(snapshot.created_at)}. Earlier values were not recorded.
        </p>
      )}
      {changes.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table aria-label="Product changes" className="w-full text-left text-xs tabular-nums">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th scope="col" className="w-20 border-r bg-slate-100 px-3 py-2">Value</th>
                {changes.map(key => (
                  <th key={key} scope="col" className="min-w-24 px-3 py-2">{label(key)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[['Previous', previous], ['New', snapshot]].map(([title, values]) => (
                <tr key={title} className="text-slate-500 last:bg-primary/5 last:font-semibold last:text-primary">
                  <th scope="row" className="border-r bg-white px-3 py-3">{title}</th>
                  {changes.map(key => (
                    <td key={key} className="max-w-52 px-3 py-3 [overflow-wrap:anywhere]">{valueText(values[key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {initial && row.type !== PRODUCT_TYPES.VARIANT && (
        <InitialData snapshot={snapshot} Pricing={Pricing} />
      )}
      {initial && entry.variants?.length > 0 && (
        <div className="space-y-3 border-t pt-3">
          <h3 className="text-xs font-semibold text-slate-500">Variants ({entry.variants.length})</h3>
          {entry.variants.map(variant => (
            <details key={variant.id} className="space-y-3">
              <summary className="cursor-pointer break-words text-xs font-semibold text-primary">
                {[variant.variant_label || variant.name, variant.display_id || variant.item_code].filter(Boolean).join(' \u2014 ')}
              </summary>
              <InitialData snapshot={variant} Pricing={Pricing} />
            </details>
          ))}
        </div>
      )}
      {!initial && !changes.length && (
        <p className="text-xs text-slate-500">{event === 'deleted' ? 'Product deleted.' : 'No field changes recorded.'}</p>
      )}
    </div>
  )
}

function HistoryEntry({ entry, Pricing, expanded, onToggle }) {
  const row = mapProduct(entry.snapshot)
  const identity = [row.name, row.variantLabel, row.displayId || row.itemCode].filter(Boolean).join(' \u2014 ')
  const timestamp = formatTimestamp(entry.recordedAt)
  const action = expanded ? 'Hide details' : 'View details'
  const Icon = expanded ? EyeOff : Eye
  return (
    <li className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          {titles[entry.event]}
        </span>
        <div className="flex items-center gap-2">
          <time className="text-xs tabular-nums text-slate-500" dateTime={entry.recordedAt}>
            {timestamp}
          </time>
          <button
            type="button"
            title={action}
            aria-label={[action, identity, timestamp].join(', ')}
            aria-expanded={expanded}
            onClick={onToggle}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary aria-expanded:bg-primary/10"
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <p className="break-words font-medium">{identity}</p>
      {expanded && <EntryDetails entry={entry} Pricing={Pricing} row={row} />}
    </li>
  )
}

function Timeline({ id, order, Pricing }) {
  const [expandedId, setExpandedId] = useState(null)
  const [entries, setEntries] = useState([])
  const [request, setRequest] = useState({ cursor: null })
  const [next, setNext] = useState(null)
  const [state, setState] = useState('loading')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const params = request.cursor ? { order, cursor: request.cursor } : { order }
        const result = await apiClient.get(endpoints.products.history(id), params)
        if (!active) return
        if (!result.success) throw new Error('History unavailable')
        const { items, nextCursor } = result.data
        setEntries(old => [...old, ...items])
        setNext(nextCursor)
        setState('ready')
      } catch {
        if (active) setState('error')
      }
    }
    load()
    return () => { active = false }
  }, [id, order, request])

  function fetchPage(cursor) {
    setState('loading')
    setRequest({ cursor })
  }

  return (
    <>
      <ol className="space-y-3">
        {entries.map(entry => (
          <HistoryEntry
            key={entry.eventId}
            entry={entry}
            Pricing={Pricing}
            expanded={expandedId === entry.eventId}
            onToggle={() => setExpandedId(current => current === entry.eventId ? null : entry.eventId)}
          />
        ))}
      </ol>
      {state === 'loading' && (
        <div role="status" aria-label="Loading product history" className="space-y-3">
          {(entries.length ? [1] : [1, 2, 3]).map(index => (
            <div key={index} className="space-y-2 rounded-xl border border-slate-200 p-3 sm:px-4">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-20" />
                <Skeleton className="ml-auto h-4 w-1/3" />
                <Skeleton className="size-8 rounded-lg" />
              </div>
              <Skeleton className="h-5 w-3/5" />
            </div>
          ))}
        </div>
      )}
      {state === 'error' && (
        <div role="alert">Could not load history. <button className="text-primary underline" onClick={() => fetchPage(request.cursor)}>Retry</button></div>
      )}
      {state === 'ready' && !entries.length && <p>No history recorded yet.</p>}
      {state === 'ready' && next && (
        <Button variant="outline" className="w-full" onClick={() => fetchPage(next)}>Load more</Button>
      )}
    </>
  )
}

export function ProductHistory({ product, Pricing }) {
  const [order, setOrder] = useState('newest')
  const SortIcon = order === 'newest' ? ArrowDownNarrowWide : ArrowUpWideNarrow
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{product.type === PRODUCT_TYPES.VARIANT ? 'Product and all variants' : 'Product history'}</h2>
        <div className="relative w-52 max-w-full">
          <SortIcon aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-600 dark:text-slate-200" />
          <select
            aria-label="Sort history"
            value={order}
            onChange={event => setOrder(event.target.value)}
            className="h-11 w-full appearance-none rounded-xl border border-border bg-white pl-9 pr-9 text-sm text-slate-900 outline-hidden focus-visible:ring-2 focus-visible:ring-primary dark:border-slate-600 dark:bg-transparent dark:text-slate-100"
          >
            <option value="newest">Newest to oldest</option>
            <option value="oldest">Oldest to newest</option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-600 dark:text-slate-200" />
        </div>
      </div>
      <Timeline key={order} id={product.id} order={order} Pricing={Pricing} />
    </div>
  )
}
