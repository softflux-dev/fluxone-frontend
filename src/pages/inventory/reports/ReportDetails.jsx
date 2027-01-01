import { StockStatusBadge } from '@/components/shared/StockStatusBadge'
import { BRAND } from '@/lib/constants'
import { useEffect, useRef, useState } from 'react'
import { apiClient } from '@/api/api'
import { SupplierAvatar } from '@/components/feature/suppliers/SupplierAvatar'
import { ActionIconButton } from '@/components/shared/ActionIconButton'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { BarChart, Bar, CartesianGrid, LabelList, Legend, Line, LineChart, PieChart, Pie, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Table,TableScroll,TableActionsHead,TableActionsCell,TablePagination,TableHeader,TableHead,TableRow,TableBody,TableCell } from '@/components/ui/table'
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/select'
import { PATHS } from '@/router/paths'
import { Item } from './StockPanels'
import { columnsFor, rangeLabel, dayLabel, fmt, kinds } from './reportUtils'

const lossColors=[BRAND.deep,BRAND.purple]
const supplierColors=[BRAND.purple,BRAND.deep,'#0284c7','#059669','#d97706','#c34068','#0c899d']
const deliveryLabels={fully:'Fully delivered',partly:'Partly delivered',nothing:'Nothing received'}
const deliveryColors=['#239957','#e0a000','#e14448']
const axis={tickLine:false,axisLine:false,fontSize:11,stroke:'var(--color-muted-foreground)'}
const link='text-xs font-semibold text-primary hover:underline'
function supplierColor(id) {
  let hash=0
  for (const char of String(id)) hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0
  return supplierColors[hash%supplierColors.length]
}

const titles={reorder:'What to order first',losses:'Damaged and expired items',requests:'Supplier rating'}
const descriptions={
  reorder:'Order from the top. Select items to create a demand request. Bundles are assembled from their components.',
  losses:'Select a day or item type above to narrow the results below.',
  requests:'Rating = units received ÷ units requested for approved requests. Select a supplier to highlight its line and see its delivery breakdown.',
}



function Choices({labels,counts,value,onChange}) {
  return (
    <div className="mb-3 flex gap-2 overflow-auto border-b border-border">
      {Object.entries(labels).map(([id,label])=>(
        <button key={id} aria-pressed={value===id} onClick={()=>onChange(id)}
          className="flex shrink-0 items-center gap-2 border-b-2 border-transparent px-2 py-2 text-xs font-semibold aria-pressed:border-primary aria-pressed:text-primary">
          {label}<span className="rounded-full bg-muted px-2 py-0.5">{counts[id] || 0}</span>
        </button>
      ))}
    </div>
  )
}

function LossPanels({data,filters,paging,refine}) {
  const max=Math.max(1,...data.types.flatMap(t=>[t.damaged,t.expired]))
  const mode = ['damaged','expired']
  const leaders=mode.map(k=>[...data.types].sort((a,b)=>b[k]-a[k])[0])
  const text=leaders.map((r,i)=>r[mode[i]] ? kinds[r.kind]+' · '+fmt(r[mode[i]])+' '+mode[i] : '').filter(Boolean).join('   /   ')
  return <>
    <SurfaceCard title={'Damaged and expired units per '+data.interval+', '+rangeLabel(filters)}
      description="Select a period to see its records below.">
      <div className="h-64 min-w-0 text-xs">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.points} margin={{top:12,right:16}} onClick={state=>{
            const point=data.points[state?.activeTooltipIndex]
            if (point) refine({focus:point.date,until:point.end})
          }}>
            <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--color-border)" />
            <XAxis {...axis} dataKey="date" tickFormatter={dayLabel} minTickGap={18} />
            <YAxis {...axis} width={45} />
            <Tooltip /><Legend align="right" verticalAlign="top" height={34} />
            {mode.map((k,i)=><Bar key={k} dataKey={k} name={i?'Expired':'Damaged'} cursor="pointer"
              fill={lossColors[i]} maxBarSize={30} radius={[4,4,0,0]} isAnimationActive={false}>
              <LabelList position="top" dataKey={k} formatter={v=>v?fmt(v):''} fontSize={11} fill="var(--color-foreground)" />
            </Bar>)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SurfaceCard>
    <SurfaceCard title={'Which kind of item gets damaged or expires most, '+rangeLabel(filters)} description={text}>
      <TableScroll className="rounded-lg">
        <Table scroll={false} className="min-w-[820px] table-fixed text-left text-xs">
          <TableHeader><TableRow className="text-[11px] tracking-wide uppercase [&_th]:px-2 [&_th]:py-2">
            <TableHead className="w-40">Kind</TableHead>
            <TableHead>Units</TableHead>
            <TableHead className="w-56">Damaged most</TableHead>
            <TableHead className="w-56">Expired most</TableHead>
          </TableRow></TableHeader>
          <TableBody className="[&_td]:px-2 [&_td]:py-3">
            {data.types.map(t=>{
              const selected=paging.kind===t.kind
              return <TableRow key={t.kind} onClick={()=>refine({kind:selected?undefined:t.kind})}
                className={selected?'cursor-pointer bg-primary/5 hover:bg-primary/10':'cursor-pointer hover:bg-slate-50 dark:hover:bg-muted'}>
                <TableCell>
                  <button type="button" aria-pressed={selected} className="cursor-pointer text-left text-sm font-semibold aria-pressed:text-primary">
                    {kinds[t.kind]}
                    <small className="block font-normal text-muted-foreground">{t.affected} of {t.total} affected</small>
                  </button>
                </TableCell>
                <TableCell>
                  <div className="space-y-1">{mode.map((k,i)=>(
                    <div className="flex items-center gap-2 pr-10 tabular-nums" key={k} title={k}>
                      <span className="sr-only">{k} </span>
                      <div className="h-2.5 shrink-0 rounded-sm" style={{background:lossColors[i],width:t[k]*100/max+'%'}} />{fmt(t[k])}
                    </div>
                  ))}</div>
                </TableCell>
                {[t.topDamaged,t.topExpired].map((r,i)=>(
                  <TableCell key={mode[i]}>
                    {r ? <Item row={r} detail={fmt(r[mode[i]])+' units'} /> :
                      <span className="block pl-14 text-sm text-muted-foreground">None</span>}
                  </TableCell>
                ))}
              </TableRow>
            })}
          </TableBody>
        </Table>
      </TableScroll>
    </SurfaceCard>
  </>
}

function SupplierCharts({data,selected,clear}) {
  const rows=data.rows
  const split=selected || data.donut
  const donut=Object.entries(deliveryLabels).map(([key,name])=>({name,value:split[key]}))
  const points=data.points.map((p,i)=>({date:p.date,...Object.fromEntries(rows.map((r,j)=>['v'+j,r.series[i]]))}))
  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(13rem,1fr)]">
      <div className="min-w-0">
        {rows.some(row=>row.missingDates) && <p className="mb-2 text-xs text-muted-foreground">Lines are hidden for suppliers with missing approval or receipt dates.</p>}
        <div className="mb-2 flex justify-between text-sm font-semibold">Rating by {data.interval}
          {selected && <button className={link} onClick={clear}>Show all suppliers</button>}
        </div>
        <div className="h-60 text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{right:16,top:10}}>
              <CartesianGrid vertical={false} stroke="var(--color-border)" />
              <XAxis dataKey="date" {...axis} tickFormatter={dayLabel} minTickGap={22} />
              <YAxis {...axis} width={50} domain={[0,100]} tickFormatter={v=>v+'%'} />
              <Tooltip itemSorter={entry=>-Number(entry.value)} formatter={v=>fmt(v)+'%'} />
              {rows.map((r,i)=><Line key={r.supplierId} dataKey={'v'+i} name={r.supplier} strokeWidth={selected===r?3:2}
                strokeOpacity={selected && selected!==r?0.3:1}
                stroke={supplierColor(r.supplierId)} dot={r.series.filter(v=>v!=null).length===1} isAnimationActive={false} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="px-4 lg:border-l lg:border-border">
        <strong className="text-sm">{selected?.supplier || 'All matching suppliers'}</strong>
        <div className="relative mx-auto h-40 w-44">
          <PieChart width={176} height={160}><Pie data={donut} dataKey="value" innerRadius={48} outerRadius={72} isAnimationActive={false}>
            {donut.map((s,i)=><Cell key={s.name} fill={deliveryColors[i]} />)}
          </Pie><Tooltip /></PieChart>
          <span className="pointer-events-none absolute inset-0 grid place-content-center text-center text-xs">
            <strong className="text-xl">{donut.reduce((n,r)=>n+r.value,0)}</strong>requests
          </span>
        </div>
        {donut.map((s,i)=><div key={s.name} className="flex gap-2 py-1 text-xs">
          <span style={{color:deliveryColors[i]}}>●</span>{s.name}<strong className="ml-auto">{s.value}</strong>
        </div>)}
      </div>
    </div>
  )
}

function Coverage({data,onReorder}) {
  const navigate=useNavigate()
  return <SurfaceCard padding="compact" title="Items still to request" description="Items that need stock today and have no open demand request"
    actions={<>
      <button type="button" className={link} onClick={onReorder}>See the items in Reorder Planning →</button>
      <Button type="button" variant="brand" size="sm" onClick={()=>navigate(PATHS.inventory.ordersGenerate)}>Create demand request</Button>
    </>}>
    <div className="grid gap-3 md:grid-cols-3">
      {data.needs.map(g=>(
        <div className="space-y-1.5 rounded-lg border border-border p-3 text-xs" key={g.label}>
          <div className="flex items-center gap-2"><strong>{g.label}</strong><span className="ml-auto text-muted-foreground">{g.total} {g.total===1?'item':'items'}</span></div>
          <p><strong className="mr-1 text-xl tabular-nums text-slate-800 dark:text-slate-100">{fmt(g.total-g.open)}</strong> not requested yet</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full" style={{
              width:(g.total?g.open*100/g.total:0)+'%',
              background:`linear-gradient(90deg, ${BRAND.purple}, ${BRAND.deep})`,
            }} />
          </div>
          <p className="text-muted-foreground">{g.open} already requested</p>
        </div>
      ))}
    </div>
  </SurfaceCard>
}

function DetailCell({row,field,selectSupplier,selected}) {
  switch(field) {
    case 'reason': {
      const reason = row.reason?.trim().toLowerCase().replace(/[_-]+/g,' ')
      if (reason==='stock out') return <StockStatusBadge status="out" label="Stock out" />
      if (reason==='stock in') return <StockStatusBadge status="in" label="Stock in" />
      return row.reason || '—'
    }
    case 'priority': return <StockStatusBadge status={{1:'out',2:'low',3:'near'}[row.priority]} />
    case 'name': return <div className="min-w-40"><Item row={row} catalog /></div>
    case 'category': return <>{row.category || 'Uncategorised'}<small className="block text-muted-foreground">{row.subcategory}</small></>
    case 'stock': return <div className="flex min-w-36 items-center gap-2">
      <span>{fmt(row.stock)} / {fmt(row.threshold)}</span>
      <div className="h-1.5 max-w-56 flex-1 rounded bg-muted"><div className="h-full rounded"
        style={{background:['#dc2626','#e69b00',BRAND.purple][row.priority-1],width:Math.max(0,Math.min(100,row.stock*100/(row.threshold || 1)))+'%'}} /></div>
    </div>
    case 'lastDate': return row.lastDate ? <>{fmt(row.lastUnits)} units<small className="block text-muted-foreground">{row.lastDate}</small></> : 'Never'
    case 'requested': return row.requested ? fmt(row.requested)+' units':'—'
    case 'value': return <strong className="text-red-600">{fmt(row.value)}</strong>
    case 'supplier': return <button type="button" className="flex cursor-pointer items-center gap-2.5 text-left" onClick={selectSupplier} aria-pressed={selected}>
      <SupplierAvatar key={row.imageUrl} row={{companyName:row.supplier,imageUrl:row.imageUrl}} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold hover:text-primary">{row.supplier}</span>
        <span className="font-mono text-xs font-semibold text-primary">{row.code}</span>
        <span className="ml-2 text-xs text-muted-foreground">{row.requests} {row.requests===1?'request':'requests'}</span>
      </span>
    </button>
    case 'rating': return <div className="flex items-center gap-2 whitespace-nowrap">
      <strong>{fmt(row.rating)}%</strong>
      <StockStatusBadge status={row.grade==='Good'?'in':row.grade==='Average'?'low':'out'} label={row.grade} />
    </div>
    case 'received': return fmt(row.received)+' / '+fmt(row.units)
    case 'wait': return row.wait==null ? '—' : <span className={row.wait>=7?'font-semibold text-red-600':''}>{row.wait} {row.wait===1?'day':'days'}</span>
    default: return fmt(row[field])
  }
}

function RequestPanel({items,suppliers,close,bundles}) {
  const navigate=useNavigate()
  const [supplierId,setSupplierId]=useState('')
  const [quantities,setQuantities]=useState(()=>Object.fromEntries(items.map(r=>[r.id,r.lastUnits ?? ''])))
  const valid=supplierId && items.every(r=>Number.isSafeInteger(Number(quantities[r.id])) && Number(quantities[r.id])>=1)
  function proceed() {
    if (!valid) return
    const reorderItems=items.map(r=>({...r,quantity:Number(quantities[r.id])}))
    navigate(PATHS.inventory.ordersGenerate,{state:{supplierId,reorderItems}})
  }
  return <Dialog open onOpenChange={open=>{if (!open) close()}}>
    <DialogContent className="sm:max-w-xl">
      <DialogHeader><DialogTitle>Create demand request ({items.length})</DialogTitle></DialogHeader>
      {bundles.length>0 && <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">{bundles.length} selected bundles excluded. Order their components separately.</summary>
        <div className="max-h-28 space-y-2 overflow-y-auto py-2">{bundles.map(row=><Item key={row.id} row={row} />)}</div>
      </details>}
      <label className="grid gap-2 text-sm font-medium">Supplier
        <NativeSelect value={supplierId} onChange={e=>setSupplierId(e.target.value)}>
          <option value="">{suppliers.length?'Choose an active supplier':'No active suppliers in this branch'}</option>
          {suppliers.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </NativeSelect>
      </label>
      <p className="text-xs text-muted-foreground">Use one supplier per request. Quantities start from the last order when available. Review and submit on the next page.</p>
      <div className="max-h-[45vh] overflow-y-auto divide-y">
        {items.map(r=><div className="flex items-center justify-between gap-3 py-3" key={r.id}>
          <div><Item row={r} />
            {r.requested>0 && <small className="text-amber-700">{fmt(r.requested)} units already requested</small>}
          </div>
          <label className="grid gap-1 text-xs">Quantity
            <input className="h-9 w-24 rounded-md border bg-background px-2" type="number" required min="1" step="1"
              aria-label={'Quantity for '+r.name} value={quantities[r.id]} onChange={e=>setQuantities({...quantities,[r.id]:e.target.value})} />
          </label>
        </div>)}
      </div>
      <DialogFooter><Button variant="outline" onClick={close}>Cancel</Button>
        <Button variant="brand" disabled={!valid} onClick={proceed}>Continue</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}

export function ReportDetails({data,filters,paging,change,chosen,setChosen,exportButton,onReorder}) {
  const navigate=useNavigate()
  const [supplier,setSupplier]=useState(null)
  const [creating,setCreating]=useState(false)
  const {page,limit,sort,direction}=paging
  const pages=Math.max(1,Math.ceil(data.total/limit))
  const reorder=data.tab==='reorder'
  const losses=data.tab==='losses'
  const requests=data.tab==='requests'
  const selected=data.rows.find(r=>r.supplierId===supplier)
  const fields=columnsFor(data)
  const columns=reorder ? {name:fields.name,...fields} : {...fields,...(requests?{link:''}:{})}
  if (reorder && paging.priority) delete columns.priority
  const refine=patch=>change({page:1,sort:undefined,direction:'asc',...patch})
  const [selecting,setSelecting]=useState(false)
  const [selectionError,setSelectionError]=useState('')
  const active=useRef(false)
  useEffect(()=>{
    active.current=true
    return ()=>{active.current=false}
  },[])
  const selection=Object.values(chosen)
  const orderable=selection.filter(r=>r.kind!=='bundle')
  const bundles=selection.filter(r=>r.kind==='bundle')
  const matching=selection.filter(r=>!paging.priority || r.priority===paging.priority)
  const allChecked=data.total>0 && matching.length===data.total && data.rows.every(r=>chosen[r.id])
  async function toggleAll(checked) {
    setSelectionError('')
    if (!checked) return toggle(matching,false)
    if (data.total===data.rows.length) return toggle(data.rows,true)
    setSelecting(true)
    try {
      const result=await apiClient.get('/inventory/reports/reorder',{...filters,...paging,page:1,download:'csv'})
      if (!active.current) return
      if (!result.success || !Array.isArray(result.data?.rows) || result.data.rows.length!==result.data.total) {
        throw new Error('Incomplete selection')
      }
      toggle(result.data.rows,true)
    } catch {
      if (active.current) setSelectionError('Could not select all items. Please try again.')
    } finally {
      if (active.current) setSelecting(false)
    }
  }
  function toggle(rows,checked) {
    const next={...chosen}
    for (const row of rows) {
      if (checked) next[row.id]=row
      else delete next[row.id]
    }
    setChosen(next)
  }
  return <>
    {creating && <RequestPanel items={orderable} bundles={bundles} suppliers={data.suppliers} close={()=>setCreating(false)} />}
    {losses && <LossPanels {...{data,filters,paging,refine}} />}
    <SurfaceCard title={titles[data.tab]} description={descriptions[data.tab]} actions={<>
      {reorder && <span role="status" className="text-xs text-muted-foreground">
        {selecting ? 'Selecting all items…' : selection.length>0 && selection.length+' selected'+(bundles.length?' · '+bundles.length+' bundles require component orders':'')}
      </span>}
      {reorder && <Button variant="brand" disabled={selecting || !orderable.length}
        onClick={()=>setCreating(true)}>
        Create demand request {orderable.length>0 && '('+orderable.length+')'}
      </Button>}
      {losses && <NativeSelect className="w-52" aria-label="Loss type" value={paging.lossType || ''}
        onChange={e=>refine({lossType:e.target.value || undefined})}>
        <option value="">Damaged and expired</option><option value="damaged">Damaged only</option><option value="expired">Expired only</option>
      </NativeSelect>}
      {exportButton}
    </>}>
      {selectionError && <p role="alert" className="text-sm text-destructive">{selectionError}</p>}
      {reorder && <Choices labels={['All','Out of stock','Low stock','Near threshold']}
        counts={data.cards.map(c=>c[1])} value={String(paging.priority || 0)} onChange={key=>refine({priority:Number(key)||undefined})} />}
      {losses && <>
        <Choices labels={{items:'By item',categories:'By category',records:'All records'}} value={data.view}
          counts={data.counts} onChange={view=>refine({view})} />
        <div className="mb-2 flex gap-2">
          {paging.kind && <Button size="sm" variant="outline" onClick={()=>refine({kind:undefined})}>{kinds[paging.kind]} <X className="size-3" /></Button>}
          {paging.focus && <Button size="sm" variant="outline" onClick={()=>refine({focus:undefined,until:undefined})}>
            {paging.focus} – {paging.until} <X className="size-3" /></Button>}
        </div>
      </>}
      {requests && <>
        <Choices labels={{all:'All suppliers',fully:'Deliver fully',partly:'Deliver partly',nothing:'Nothing received'}}
          counts={data.counts} value={paging.delivery || 'all'} onChange={key=>refine({delivery:key==='all'?undefined:key})} />
        <SupplierCharts data={data} selected={selected} clear={()=>setSupplier(null)} />
      </>}
      <TableScroll className="rounded-lg">
        <Table scroll={false} className="min-w-[900px] text-left text-xs">
          <TableHeader><TableRow className="text-[11px] tracking-wide uppercase [&_th]:px-2 [&_th]:py-2">
            {reorder && <TableHead className="w-11 text-center"> <input type="checkbox" className="size-3.5 cursor-pointer align-middle accent-primary disabled:cursor-not-allowed" aria-label="Select all matching items across all pages" disabled={selecting || !data.total}
              checked={allChecked}
              ref={node=>{if(node) node.indeterminate=matching.length>0 && !allChecked}}
              onChange={e=>toggleAll(e.target.checked)} /></TableHead>}
            {Object.entries(columns).map(([key,label])=>{
              if (key==='link') return <TableActionsHead key={key} />
              return <TableHead key={key} aria-sort={sort===key ? direction==='asc'?'ascending':'descending':'none'}>
                {label && <button className="flex cursor-pointer items-center gap-1 whitespace-nowrap font-semibold uppercase tracking-wide hover:text-primary" onClick={()=>change({
                  sort:key,direction:sort===key && direction==='asc'?'desc':'asc',page:1,
                })}>{label}</button>}
              </TableHead>
            })}
          </TableRow></TableHeader>
          <TableBody className="[&_td]:px-2 [&_td]:py-3">
            {data.rows.map((row,idx)=>{
              const selectSupplier=()=>setSupplier(supplier===row.supplierId?null:row.supplierId)
              return <TableRow key={idx} className={selected===row || chosen[row.id]?'bg-primary/5 hover:bg-primary/10':'hover:bg-slate-50 dark:hover:bg-muted'}>
                {reorder && <TableCell className="text-center"> <input type="checkbox" className="size-3.5 cursor-pointer align-middle accent-primary disabled:cursor-not-allowed" aria-label={'Select '+row.name} disabled={selecting}
                  checked={Boolean(chosen[row.id])} onChange={e=>toggle([row],e.target.checked)} /></TableCell>}
                {Object.keys(columns).map(field=>field==='link' ?
                  <TableActionsCell key={field}>
                    <ActionIconButton action="view" label={'View requests for '+row.supplier}
                      onClick={()=>navigate(PATHS.inventory.orders, {
                        state: { supplierReport: {
                          supplierId: row.supplierId, name: row.supplier,
                          products: {
                            productSearch: filters.q, categoryId: filters.category_id,
                            subcategoryId: filters.subcategory_id, variant: filters.variant, bundle: filters.bundle,
                          },
                          from: filters.from, to: filters.to,
                        } },
                      })} />
                  </TableActionsCell> :
                  <TableCell key={field} className="py-3 tabular-nums">
                  <DetailCell {...{row,field,selectSupplier}} selected={selected===row} />
                </TableCell>)}
              </TableRow>
            })}
          </TableBody>
        </Table>
        {!data.total && <p className="p-8 text-center text-sm text-muted-foreground">{reorder && !data.cards[0][1] ? 'Nothing to reorder. All items are above their threshold point.' : 'No matching records for these filters.'}</p>}
      </TableScroll>

      {requests && <p className="mt-3 text-xs text-muted-foreground">
        Good ≥ {data.limits.good}% · Average ≥ {data.limits.average}% and below {data.limits.good}% · Poor below {data.limits.average}%. Select a supplier to highlight its line.
      </p>}
      <TablePagination loading={selecting} alwaysShow page={page} pageCount={pages} totalItems={data.total}
        pageSize={limit} showPageSize={!requests}
        onPageSizeChange={limit=>change({limit,page:1})} onPageChange={page=>change({page})} />
    </SurfaceCard>
    {requests && <Coverage data={data} onReorder={onReorder} />}
  </>
}

