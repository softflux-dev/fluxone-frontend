import { StockAvailabilityNote } from '@/components/shared/StockAvailabilityNote'
import { TABLE_PAGE_SIZE } from '@/lib/tablePagination'
import { useEffect, useState } from 'react'
import { StatCard } from '@/components/shared/StatsCards'
import { Boxes, PackageX, TriangleAlert, ArrowDownLeft, ArrowUpRight, SlidersHorizontal, ShoppingCart, Bell, PackageMinus, CalendarX, Wallet, Layers, ClipboardList, Clock, CircleCheck, PackageOpen, Truck, CircleX } from 'lucide-react'
import { Download, FileText, RefreshCw, RotateCcw, Search } from 'lucide-react'
import { apiClient } from '@/api/api'
import { PageHeader } from '@/components/shared/PageHeader'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { DateRangeFields } from '@/components/shared/DateRangeFields'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/shared/SearchableSelect'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Link, useSearchParams } from 'react-router-dom'
import { ReportDetails } from './ReportDetails'
import { ChartSkeleton,KpiCardsSkeleton } from '@/components/ui/skeleton'
import { tabs,panels,fmt,defaults,downloadCsv } from './reportUtils'
import { ordersLink } from './reportUtils'
import { StockPanels } from './StockPanels'

const tabIcons = { stock: Boxes, reorder: ShoppingCart, losses: PackageX, requests: ClipboardList }
const cardIcons = {
  stock: [Boxes, PackageX, TriangleAlert, ArrowDownLeft, ArrowUpRight, SlidersHorizontal],
  reorder: [ShoppingCart, PackageX, TriangleAlert, Bell],
  losses: [PackageMinus, CalendarX, Wallet, Layers],
  requests: [ClipboardList, Clock, CircleCheck, PackageOpen, Truck, CircleX],
}

const firstPage = { page:1,limit:TABLE_PAGE_SIZE,sort:undefined,direction:'asc' }
const sections = tab => tab==='stock' ? ['summary','timeline','sellers','reasons','health'] : tab==='losses'
  ? ['summary','lossDays','lossKinds','table'] : tab==='requests' ? ['summary','rating','table','needs'] : ['summary','table']
const get = (tab,params) => apiClient.get('/inventory/reports/'+tab,params)

function Filter({ label,value,onChange,options,placeholder,disabled=false }) {
  const id='report-'+label.toLowerCase()
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <SearchableSelect id={id} value={value} disabled={disabled} onChange={onChange}
        placeholder={placeholder || options[value]} includeEmpty={Boolean(placeholder)}
        searchPlaceholder={'Search '+label.toLowerCase()+'…'}
        options={Object.entries(options).map(([id,label])=>({id,label}))} />
    </div>
  )
}

export function InventoryReportsPage() {
  const [searchParams,setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const tab = Object.hasOwn(tabs, requestedTab) ? requestedTab : 'stock'
  const [filters,setFilters] = useState(defaults)
  const [text,setText] = useState('')
  const [tablePaging,setPaging] = useState(firstPage)
  const paging = tab==='requests' ? {...tablePaging,limit:5} : tablePaging
  const [chosen,setChosen] = useState({})
  const [revision,setRevision] = useState(0)
  const [response,setResponse] = useState({})
  const [category,setCategory] = useState('')
  const [rank,setRank] = useState('top')
  const [selection,setSelection] = useState(null)
  const [exporting,setExporting] = useState(false)
  const [exportError,setExportError] = useState('')
  const initial = defaults()
  const canReset = Boolean(text || category || rank!=='top' ||
    Object.keys(initial).some(k=>filters[k]!==initial[k]) ||
    Object.keys(tablePaging).some(k=>tablePaging[k]!==firstPage[k]))
  const valid = !filters.from || !filters.to || filters.from<=filters.to
  const key = JSON.stringify({tab,filters,paging,revision})
  const ready = valid && response.key===key
  const data = ready ? response.data : null
  const categories = response.categories || []
  const main = categories.filter(c=>!c.parentId)
  const subs = categories.filter(c=>c.parentId===filters.category_id)
  const options = list => Object.fromEntries(list.map(c=>[c.id,c.name]))

  useEffect(()=>{
    if (filters.q===text.trim()) return
    const timer = setTimeout(()=>{
      setFilters(prev=>({...prev,q:text.trim()}))
      setChosen({})
      setPaging(prev=>({...prev,page:1,focus:undefined,until:undefined}))
      setCategory('')
    },300)
    return ()=>clearTimeout(timer)
  },[text,filters.q])

  useEffect(()=>{
    if (!valid) return
    let stale = false
    const request = JSON.parse(key)
    const timer = setTimeout(async ()=>{
      const result = await get(request.tab,{...request.filters,...request.paging})
      if (!stale) setResponse(prev=>({
        key, data:result.success ? result.data : null,
        categories:result.data?.categories || prev.categories,
        error:result.error || 'Unable to load report. Please refresh.',
      }))
    },0)
    return ()=>{ stale=true; clearTimeout(timer) }
  },[key,valid])

  function patch(next) {
    setFilters(prev=>({...prev,...next}))
    setChosen({})
    setPaging(prev=>({...prev,page:1,focus:undefined,until:undefined}))
    setCategory('')
    setExportError('')
  }
  function switchTab(next) {
    if (next===tab) return
    const params = new URLSearchParams(searchParams)
    if (next === 'stock') params.delete('tab')
    else params.set('tab', next)
    setSearchParams(params, {replace:true})
    setPaging({...firstPage,limit:tablePaging.limit})
    setExportError('')
  }
  async function download(format) {
    setExporting(true)
    setExportError('')
    try {
      let full = data
      if (format==='csv' || selection.includes('table') || selection.includes('rating')) {
        const result = await get(tab,{...filters,...paging,page:1,download:format})
        if (!result.success) throw new Error(result.error)
        full = result.data
      }
      if (format==='csv') downloadCsv(full)
      else {
        const { downloadPdf } = await import('./reportPdf')
        await downloadPdf(full,{...filters,...paging},selection,rank,category)
        setSelection(null)
      }
    } catch (err) {
      setExportError(err.message || 'Download failed')
    } finally {
      setExporting(false)
    }
  }
  const disabled = exporting || !data || filters.q!==text.trim()
  const exportButton = <Button variant="outline" size="sm" disabled={disabled} onClick={()=>download('csv')}><Download className="size-4" />Export CSV</Button>
  return (
    <div className="min-w-0 space-y-4 pb-8">
      <PageHeader eyebrow="Inventory Manager Portal / Reports" title="Inventory Reports"
        description={(data ? data.branch + ' · ' : '') + 'Review current stock, plan reorders and track losses and demand requests.'}
        actions={<>
          {data && <span className="text-xs text-muted-foreground">Last updated {new Date(data.generated_at).toLocaleTimeString()}</span>}
          <Button variant="outline" onClick={()=>setRevision(v=>v+1)}><RefreshCw className="size-4" />Refresh</Button>
        </>} />
      <SurfaceCard padding="compact" title="Filter your inventory" description="Filters apply across all tabs.">
        <div className="@container">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] items-end gap-3">
            <div className="min-w-0 space-y-1.5 @lg:col-span-2">
              <Label htmlFor="inventory-reports-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <Input id="inventory-reports-search" className="pl-9" type="search" maxLength={200}
                  placeholder={tab==='requests'?'Search name, code, barcode, request ID…':'Search name, code, barcode…'}
                  value={text} onChange={e=>setText(e.target.value)} />
              </div>
            </div>
            <Filter label="Category" value={filters.category_id} options={options(main)} placeholder="All Categories"
              onChange={category_id=>patch({category_id,subcategory_id:''})} />
            <Filter label="Sub-category" value={filters.subcategory_id} options={options(subs)}
              disabled={!filters.category_id} placeholder={filters.category_id?'All Sub-categories':'Select category first'}
              onChange={subcategory_id=>patch({subcategory_id})} />
            <Filter label="Variant" value={filters.variant} options={{all:'All items',products:'Products only',variants:'Variants only'}}
              onChange={variant=>patch({variant})} />
            <Filter label="Bundle" value={filters.bundle} options={{include:'Include bundles',only:'Only bundles',exclude:'Exclude bundles'}}
              onChange={bundle=>patch({bundle})} />
            <DateRangeFields idPrefix="inventory-reports" className="contents [&>div]:w-full"
              from={filters.from} to={filters.to} onChange={patch} />
            <div>
              <Button type="button" variant="outline" size="sm" disabled={!canReset}
                className="h-10 cursor-pointer border-slate-200 px-3 text-xs text-slate-600 hover:text-slate-900 disabled:cursor-not-allowed"
                onClick={()=>{
                  setText(''); patch(defaults()); setPaging(firstPage); setRank('top')
                }}><RotateCcw className="mr-1.5 size-3.5" />Reset</Button>
            </div>
          </div>
        </div>
      </SurfaceCard>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Inventory reports" className="flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-xl border border-border bg-muted/60 p-1">
          {Object.entries(tabs).map(([key,label])=>{
            const Icon=tabIcons[key]
            return (
              <button key={key} type="button" aria-pressed={key===tab} onClick={()=>switchTab(key)}
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-pressed:bg-primary/10 aria-pressed:font-semibold aria-pressed:text-primary aria-pressed:ring-1 aria-pressed:ring-primary/20 aria-pressed:ring-inset dark:aria-pressed:text-purple-300">
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </button>
            )
          })}
        </nav>
        <div className="ml-auto flex gap-2">
          <Button variant="brand" size="sm" disabled={disabled} onClick={()=>{setExportError('');setSelection(sections(tab))}}>
            <FileText className="size-4" />Download PDF
          </Button>
        </div>
      </div>
      {exportError && !selection && <p role="alert" className="text-destructive">{exportError}</p>}
      {!valid ? <p role="alert">Choose a valid date range.</p>
        : !ready ? <><KpiCardsSkeleton count={cardIcons[tab].length} /><ChartSkeleton /></>
        : !data ? <p role="alert" className="text-destructive">{response.error}</p>
        : <>
          <div className={'grid gap-3 sm:grid-cols-2 '+(['stock','requests'].includes(tab)?'lg:grid-cols-3 2xl:grid-cols-6':'lg:grid-cols-4')}>
            {data.cards.map(([title,value,note,status],index)=>{
              const showAvailability = tab==='stock' && title==='Out of stock'
              const Wrapper = tab==='requests'?Link:'div'
              return <Wrapper key={title} {...(tab==='requests'?{to:ordersLink(filters,status?{status}:{})}:{})}>
                <StatCard label={title} icon={cardIcons[tab][index]} index={index}
                  note={showAvailability ? (
                    <StockAvailabilityNote skus={value} bundles={data.kinds.find(k=>k.kind==='bundle')?.counts[2]}>
                      {note}
                    </StockAvailabilityNote>
                  ) : note}
                  className="h-full" valueClassName="break-words text-xl font-bold"
                  value={showAvailability ? fmt(value)+(value===1?' SKU':' SKUs') : fmt(value)+(['Damaged','Expired'].includes(title)?' units':'')} />
              </Wrapper>
            })}
          </div>
          {tab==='requests' && <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <span>Choose a card to open those demand requests.</span>
            <Link className="font-semibold text-primary" to={ordersLink(filters)}>Open all demand requests →</Link>
          </div>}
          {tab==='stock' ? <StockPanels {...{data,filters,category,setCategory,rank,setRank}} onLosses={()=>switchTab('losses')} />
            : <ReportDetails onReorder={()=>switchTab('reorder')} {...{data,filters,paging,chosen,setChosen,exportButton}} change={patch=>setPaging(prev=>({...prev,...patch}))} />}
        </>}
      <Dialog open={Boolean(selection)} onOpenChange={open=>{if(!open)setSelection(null)}}>
        <DialogContent>
          <DialogHeader><DialogTitle>Download PDF · {tabs[tab]}</DialogTitle></DialogHeader>
          <div className="space-y-3 py-3">
            {sections(tab).map(key=>(
              <label key={key} className="flex items-center gap-3 text-sm">
                <input type="checkbox" className="size-4 accent-primary" checked={selection?.includes(key) ?? false}
                  onChange={e=>setSelection(prev=>e.target.checked?[...prev,key]:prev.filter(k=>k!==key))} />
                {panels[key]}
              </label>
            ))}
          </div>
          {exportError && <p role="alert" className="text-destructive">{exportError}</p>}
          <DialogFooter><Button variant="brand" disabled={disabled || !selection?.length} onClick={()=>download('pdf')}>
            {exporting?'Preparing…':'Download PDF'}
          </Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
