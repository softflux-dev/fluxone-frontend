import { PATHS } from '@/router/paths'

export const tabs = { stock:'Stock', reorder:'Reorder Planning', losses:'Damaged & Expired', requests:'Demand Requests' }
export const panels = {
  summary:'Summary',
  timeline:'Stock in vs stock out',
  sellers:'What sells most',
  reasons:'Stock in and stock out by reason',
  health:'Stock health by item type',
  table:'Full details', lossDays:'Damaged and expired units', lossKinds:'Losses by item type',
  rating:'Supplier ratings over time', needs:'Items still to request',
}
export const kinds = { single:'Single items', variant:'Variant items', bundle:'Bundles' }
export const stockLabels = kind => kind === 'bundle' ? ['Available','Low','Unavailable'] : ['In stock','Low','Out of stock']
export const fmt = n => typeof n === 'number' ? n.toLocaleString('en-US',{ maximumFractionDigits:3 }) : n ?? '—'
export const dayLabel = date => new Date(date).toLocaleDateString('en-GB',{ day:'numeric',month:'short',timeZone:'UTC' })
export function rangeLabel({from,to}) {
  if (from && to) return from+' – '+to
  return from ? 'From '+from : to ? 'Through '+to : 'All dates'
}
export const defaults = () => ({
  from:'',to:'',category_id:'',subcategory_id:'',variant:'all',bundle:'include',q:'',
})
const item = { name:'Item',category:'Category' }
const current = { stock:'Stock left / Can make',threshold:'Threshold' }
export const fields = {
  stock:{ ...item, ...current,status:'Status',sold:'Units sold' },
  reorder:{ priority:'Priority',...item,stock:'Stock left / Threshold point',lastDate:'Last ordered',requested:'Already requested' },
  losses:{ ...item,damaged:'Damaged',expired:'Expired',units:'Total units',value:'Value lost',date:'Last recorded' },
  requests:{ supplier:'Supplier',rating:'Rating',received:'Units received',fully:'Fully',partly:'Partly',nothing:'Nothing',wait:'Longest wait' },
}
export function columnsFor(data) {
  if (data.view==='categories') {
    const columns={...fields.losses}
    delete columns.name
    return columns
  }
  if (data.view==='records') return {name:item.name,date:'Date',category:item.category,status:'Type',units:'Units',value:'Value lost',reason:'Reason'}
  if (data.tab==='losses') {
    const {name,date,...rest}=fields.losses
    return {name,date,...rest}
  }
  return fields[data.tab]
}
export function exportCells(data) {
  const columns = {...columnsFor(data)}
  if (data.tab==='reorder') return { ...columns,stock:'Stock left',threshold:'Threshold',lastUnits:'Last ordered units' }
  if (data.tab==='requests') return {...columns,code:'Supplier ID',units:'Requested',grade:'Grade',requests:'Requests',rating:'Rating %'}
  return columns
}
export function timeline(data, filters, categoryId) {
  const { from,to } = data.chartRange || filters
  const step = data.interval
  const start = Date.parse(from)
  const bucket = date => step === 'month' ? date.slice(0,7) + '-01'
    : step === 'week' ? new Date(start + Math.floor((Date.parse(date)-start)/604800000)*604800000).toISOString().slice(0,10)
    : date
  const bins = new Map()
  for (let ms=start;ms<=Date.parse(to);ms+=86400000) {
    const date = new Date(ms).toISOString().slice(0,10)
    const id = bucket(date)
    if (!bins.has(id)) bins.set(id,{ date, incoming:0,outgoing:0,leaders:new Map() })
  }
  const totals = new Map()
  for (const day of data.days) {
    const id = day.categoryId || 'none'
    const group = totals.get(id) || { id,name:day.category,units:0,peak:0 }
    group.units += day.outgoing
    if (day.outgoing > group.peak) Object.assign(group,{ peak:day.outgoing,date:day.date })
    totals.set(id,group)
    if (categoryId && categoryId !== id) continue
    const bin = bins.get(bucket(day.date))
    if (!bin) continue
    bin.incoming += day.incoming
    bin.outgoing += day.outgoing
    if (day.outgoing) bin.leaders.set(day.category,(bin.leaders.get(day.category)||0)+day.outgoing)
  }
  const days = [...bins.values()].map(b => ({
    ...b,difference:b.incoming-b.outgoing,
    leaders:[...b.leaders].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,n])=>k+' ('+fmt(n)+')').join(', '),
  }))
  return { days,top:[...totals.values()].filter(g=>g.units>0).sort((a,b)=>b.units-a.units).slice(0,5) }
}

export function tableData(data) {
  const labels = exportCells(data)
  const columns = Object.keys(labels)
  const headers = columns.flatMap(k => k === 'name' ? ['Item','Item ID','Type'] :
    k === 'category' ? ['Category','Subcategory'] : [labels[k]])
  const rows = data.rows.map(r => columns.flatMap(k => k === 'name' ? [r.name,r.code,kinds[r.kind]] :
    k === 'category' ? [r.category,r.subcategory] : [k==='priority'?r.status:r[k]]))
  return { headers,rows }
}

export function downloadCsv(data) {
  const { headers,rows } = tableData(data)
  const quote = value => {
    const safe = typeof value === 'string' && /^\s*[=+@-]/.test(value) ? "'" + value : value
    return '"' + String(safe ?? '').replaceAll('"','""') + '"'
  }
  const text = [headers,...rows].map(row => row.map(quote).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF',text],{ type:'text/csv;charset=utf-8' }))
  a.download = 'inventory-' + data.tab + '-' + data.generated_at.slice(0,10) + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),1000)
}

export function ordersLink(filters,extras={}) {
  const params = new URLSearchParams(extras)
  if (filters.from) params.set('from',filters.from)
  if (filters.to) params.set('to',filters.to)
  if (!params.toString()) return PATHS.inventory.orders
  params.set('source','reports')
  return PATHS.inventory.orders+'?'+params
}
