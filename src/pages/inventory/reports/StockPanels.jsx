import { TableThumbnail } from '@/components/shared/TableThumbnail'
import { ProductTypePill } from '@/components/feature/products/ProductStatusToggle'
import { BRAND } from '@/lib/constants'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { Input } from '@/components/ui/input'
import { PATHS } from '@/router/paths'
import { dayLabel,rangeLabel,fmt,kinds,panels,stockLabels,timeline } from './reportUtils'

const palette = [BRAND.purple, BRAND.deep, '#b56ac4']
const linkStyle = 'text-xs font-semibold text-primary hover:underline'
const movementTick = new Intl.NumberFormat('en-US', {
  notation: 'compact', maximumSignificantDigits: 3,
}).format
const axis = { tickLine:false,axisLine:false,fontSize:11,stroke:'var(--color-muted-foreground)' }
const control = params => PATHS.inventory.control + '?' + new URLSearchParams({ source:'reports',...params })

export function Item({ row, detail, catalog = false }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <TableThumbnail key={row.image || row.id} src={row.image} name={row.name} />
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold">{row.name}</p>
        <p className={catalog?'select-all whitespace-nowrap font-mono text-xs font-semibold text-primary':'text-xs text-muted-foreground'}>{row.code}{detail && ' · ' + detail}</p>
        {catalog && <ProductTypePill type={row.kind} className="mt-1" />}
      </div>
    </div>
  )
}

function Hover({ active,payload }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div className="max-w-64 space-y-1 rounded-xl border border-border bg-card p-3 text-xs shadow-lg">
      <strong>{point.date || point.label}</strong>
      {point.date ? <>
        <p>Stock in {fmt(point.incoming)} · Stock out {fmt(point.outgoing)}</p>
        <p>Difference {fmt(point.difference)}</p>
        {point.leaders && <p>Most out · {point.leaders}</p>}
      </> : <>
        {point.entries != null && <p>{fmt(point.entries)} entries</p>}
        <p>{fmt(point.units)} units · {point.share}%</p>
      </>}
    </div>
  )
}

function CategoryPicker({ options,value,onChange }) {
  const [search,setSearch] = useState('')
  return (
    <details className="relative w-52 text-sm" onBlur={e=>{
      if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open=false
    }}>
      <summary className="block list-none [&::-webkit-details-marker]:hidden cursor-pointer truncate rounded-lg border border-border bg-card px-3 py-2">
        {options.find(o=>o.id===value)?.name || 'All categories'}
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-60 rounded-lg border border-border bg-card p-2 shadow-lg">
        <Input aria-label="Search graph categories" placeholder="Search categories" value={search} onChange={e=>setSearch(e.target.value)} />
        <div className="mt-1 max-h-60 overflow-auto">
          {[{id:'',name:'All categories'},...options].filter(c=>c.name.toLowerCase().includes(search.toLowerCase())).map(c=>(
            <button className="block w-full rounded p-2 text-left hover:bg-muted" key={c.id} onClick={e=>{
              e.currentTarget.closest('details').open=false
              setSearch('')
              onChange(c.id)
            }}>{c.name}</button>
          ))}
        </div>
      </div>
    </details>
  )
}

function MovementChart({ data,filters,category,setCategory }) {
  const {days,top} = useMemo(()=>timeline(data,filters,category),[data,filters,category])
  const options = data.categories.filter(c=>!c.parentId)
  if (data.days.some(d=>!d.categoryId)) options.push({id:'none',name:'Uncategorised'})
  return (
    <SurfaceCard title={panels.timeline + ' · ' + rangeLabel(filters)}
      description={'Units per ' + data.interval} actions={<>
        <span className="text-xs"><span style={{color:BRAND.purple}}>●</span> Stock in</span>
        <span className="text-xs"><span style={{color:BRAND.deep}}>●</span> Stock out</span>
        <CategoryPicker options={options} value={category} onChange={setCategory} />
      </>}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(15rem,1fr)]">
        <div className="h-64 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={days} margin={{top:12,right:22,bottom:5,left:10}}>
              <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--color-border)" />
              <XAxis {...axis} dataKey="date" padding={{left:10,right:8}} tickFormatter={dayLabel} minTickGap={20} />
              <YAxis {...axis} width={64} tickMargin={8} tickFormatter={movementTick} domain={[0,'auto']} />
              <Tooltip content={<Hover />} />
              {['incoming','outgoing'].map((key,i)=>(
                <Area key={key} type="monotoneX" dataKey={key} stroke={i ? BRAND.deep : BRAND.purple} fill={i ? BRAND.deep : BRAND.purple}
                  fillOpacity={0.12} strokeWidth={2.5} dot={days.length<=31 ? {r:3,fill:'var(--color-card)',strokeWidth:2} : false} activeDot={{r:5}} isAnimationActive={false} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="divide-y divide-border">
          <div className="flex justify-between pb-2 text-xs font-semibold"><span>Top 5 categories</span>Units out</div>
          {top.map(c=>(
            <button className="flex w-full items-center justify-between gap-3 rounded px-1 py-2 text-left text-sm hover:bg-muted"
              key={c.id} aria-pressed={category===c.id} onClick={()=>setCategory(c.id)}>
              <span className="font-medium">{c.name}<small className="block text-muted-foreground">Busiest day · {dayLabel(c.date)}</small></span>
              <strong>{fmt(c.units)}</strong>
            </button>
          ))}
          {!top.length && <p className="pt-4 text-sm text-muted-foreground">No units out in this range.</p>}
        </div>
      </div>
    </SurfaceCard>
  )
}

function Columns({ rows, colors }) {
  return (
    <div className="relative min-h-52 min-w-0 self-stretch">
      <ResponsiveContainer className="!absolute inset-0" width="100%" height="100%">
        <BarChart data={rows} margin={{top:24,left:8,right:8,bottom:0}}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" strokeOpacity={0.65} />
          <YAxis hide tickCount={5} allowDecimals={false} />
          <XAxis {...axis} axisLine={{stroke:'var(--color-border)'}} dataKey="label" interval={0} height={30} tick={{fontSize:10}} />
          <Tooltip content={<Hover />} cursor={{fill:'var(--color-muted)'}} />
          <Bar dataKey="units" maxBarSize={70} radius={[5,5,0,0]} isAnimationActive={false}>
            {rows.map((r,i)=><Cell key={r.label} fill={colors[i] || colors[0]} />)}
            <LabelList dataKey="units" position="top" formatter={fmt} fontSize={11} fill="var(--color-foreground)" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function StockPanels({ data,filters,category,setCategory,rank,setRank,onLosses }) {
  const totals = data.kinds.map(r=>({...r,label:kinds[r.kind].split(' ')[0]+' '+r.share+'%'}))
  const dates = {from:filters.from,to:filters.to}
  const allItems = {tab:'thresholds'}
  return (
    <>
      <MovementChart {...{data,filters,category,setCategory}} />
      <SurfaceCard title={panels.sellers} description="Share of units sold, counting bundle components once"
        actions={<div className="flex rounded-lg bg-muted p-1">
          {['top','lowest'].map(k=>(
            <button key={k} aria-pressed={rank===k} onClick={()=>setRank(k)}
              className="rounded-md px-3 py-1.5 text-xs font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground">
              {k==='top' ? 'Top selling' : 'Lowest selling'}
            </button>
          ))}
        </div>}>
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
          <Columns rows={totals} colors={palette} />
          {data.kinds.map((group,i)=>(
            <section key={group.kind} className="flex min-w-0 flex-col rounded-xl border border-border p-3">
              <div className="flex items-center justify-between border-b border-border pb-2 text-sm font-semibold">
                <span><span style={{color:palette[i]}}>● </span>{kinds[group.kind]}</span>
                <span>{fmt(group.units)} ({group.share}%)</span>
              </div>
              {group[rank].map(r=>(
                <div key={r.id} className="flex items-center justify-between gap-2 border-b border-border/60 py-2 text-sm">
                  <Item row={r} detail={r.kind==='bundle' ? 'Can make '+fmt(r.stock) : fmt(r.stock)+' left'} />
                  <strong>{fmt(r.sold)}</strong>
                </div>
              ))}
              {!group[rank].length && <p className="text-xs text-muted-foreground">No matching items.</p>}
              <p className="mt-auto pt-2 text-xs text-muted-foreground">{group.kind==='bundle'
                ? fmt(group.sold)+' bundles sold · '+fmt(group.units)+' component units' : 'Units sold'}</p>
            </section>
          ))}
        </div>
      </SurfaceCard>
      <SurfaceCard title={panels.reasons} description="Units by reason">
        <div className="grid gap-4 lg:grid-cols-2">
          {[data.incoming,data.outgoing].map((rows,i)=>(
            <section key={i} className="min-w-0 rounded-xl border border-border p-3">
              <div className="flex justify-between border-b border-border pb-2 text-sm font-semibold">
                <span>{i ? 'Stock out' : 'Stock in'}</span>
                <span className={i?'text-[#412283] dark:text-violet-300':'text-primary'}>{i?'−':'+'}{fmt(data.cards[3+i][1])} units</span>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[420px]"><Columns rows={rows} colors={i ? [BRAND.deep] : [BRAND.purple]} /></div>
              </div>
            </section>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-5">
          <Link className={linkStyle} to={control({...dates,tab:'in'})}>Stock in log →</Link>
          <Link className={linkStyle} to={control({...dates,tab:'out'})}>Stock out log →</Link>
          <button className={linkStyle} onClick={onLosses}>Damaged &amp; expired details →</button>
        </div>
      </SurfaceCard>
      <SurfaceCard title={panels.health} description="Current stock · Choose a status to view matching items in Control"
        actions={<Link className={linkStyle} to={control(allItems)}>Open all items →</Link>}>
        <div className="w-full divide-y divide-border/70">
          {['single','variant','bundle'].map(kind=>{
            const row = data.kinds.find(r=>r.kind===kind)
            return (
              <div key={kind} className="grid items-center gap-3 py-2 first:pt-0 last:pb-0 sm:grid-cols-[8rem_minmax(0,1fr)_5.5rem]">
                <div className="text-sm font-semibold">{kinds[kind]}<small className="block font-normal text-muted-foreground">{row.total} items</small></div>
                <div className="flex min-h-7 gap-0.5 overflow-hidden rounded sm:min-h-6">
                  {row.counts.map((count,i)=>count>0 && (
                    <Link key={i} style={{flex:count}} className={'grid min-w-16 place-items-center px-1 text-center text-xs font-semibold '+[
                      'bg-primary/10 text-primary hover:bg-primary/20','bg-primary text-primary-foreground hover:brightness-110','bg-[#412283] text-white hover:brightness-125'][i]}
                      to={control({...allItems,kind,status:['in','low','out'][i]})}>
                      {count} {stockLabels(kind)[i]}
                    </Link>
                  ))}
                  {!row.total && <span className="m-auto text-xs text-muted-foreground">No items</span>}
                </div>
                <Link className={linkStyle+' sm:justify-self-end'} to={control({...allItems,kind})}>See items →</Link>
              </div>
            )
          })}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Low means at or below threshold. Bundles are low when 1–10 can be made, unavailable at zero.</p>
      </SurfaceCard>
    </>
  )
}
