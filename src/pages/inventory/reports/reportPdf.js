import { jsPDF } from 'jspdf'
import { imageUrlToPngDataUrl } from '@/lib/export/pdfImage'
import { exportCells, rangeLabel, fmt, kinds, panels, stockLabels, tabs, timeline } from './reportUtils'

export async function downloadPdf(data,filters,selection,rank,category) {
  const doc = new jsPDF({ orientation:'landscape',unit:'pt',format:'a4',compress:true })
  const width = doc.internal.pageSize.getWidth()
  const bottom = doc.internal.pageSize.getHeight()-30
  const margin = 32
  const body = width-2*margin
  const navy = '#193963'
  const categoryName = id => data.categories.find(c=>c.id===id)?.name || (id==='none'?'Uncategorised':'All')
  const info = [
    data.branch, rangeLabel(filters),
    'Category '+categoryName(filters.category_id), 'Subcategory '+categoryName(filters.subcategory_id),
    ...['priority','view','lossType','focus','until','kind','delivery'].filter(k=>filters[k]).map(k=>k+' '+filters[k]),
    'Variant '+filters.variant, 'Bundle '+filters.bundle, 'Search '+(filters.q || 'All'),
    'Generated '+new Date(data.generated_at).toLocaleString(), 'User '+data.author,
  ].join('  |  ')
  let y = 0
  const font = (size,bold=false,color=navy) => doc.setFont('helvetica',bold?'bold':'normal').setFontSize(size).setTextColor(color)
  function header() {
    font(10,true).text('SOFTWARE FLUX SOLUTIONS',width/2,28,{align:'center'})
    font(16,true).text(tabs[data.tab]+' Report',width/2,50,{align:'center'})
    const lines = font(9).splitTextToSize(info,body)
    doc.text(lines,margin,68)
    y = 84+lines.length*11
  }
  function nextPage() { doc.addPage(); header() }
  header()
  const images = new Map()
  async function drawItem(row,x,cy) {
    if (row.image && !images.has(row.image)) images.set(row.image,await imageUrlToPngDataUrl(row.image,60))
    const image = images.get(row.image)
    if (image) {
      doc.saveGraphicsState()
      doc.circle(x,cy,10,null).clip().discardPath()
      doc.addImage(image.dataUrl,'PNG',x-10,cy-10,20,20)
      doc.restoreGraphicsState()
    } else {
      doc.saveGraphicsState()
      doc.setDrawColor('#cbd5e1').setFillColor('#f8fafc').setLineWidth(0.5)
      doc.setLineDashPattern([1,1],0).roundedRect(x-11,cy-11,22,22,3,3,'FD')
      doc.setLineDashPattern([],0).setDrawColor('#64748b')
      doc.rect(x-3,cy-8,6,5).line(x-4,cy-9,x+4,cy-2)
      font(4,true,'#475569').text(['No Image','Available'],x,cy+3,{align:'center'})
      doc.restoreGraphicsState()
    }
  }
  async function table(title,labels,rows) {
    const weights = labels.map(label=>['Item','Category','Reason','Most out'].includes(label)?2:1)
    const widths = weights.map(w=>w*body/weights.reduce((a,b)=>a+b,0))
    const positions = widths.map((_,i)=>margin+widths.slice(0,i).reduce((a,b)=>a+b,0))
    function heading() {
      font(12,true).text(title,margin,y)
      y+=8
      doc.setFillColor(navy).rect(margin,y,body,29,'F')
      labels.forEach((label,i)=>{
        const lines = font(8,true,'#ffffff').splitTextToSize(label,widths[i]-10)
        doc.text(lines,positions[i]+5,y+12)
      })
      y+=29
    }
    if (y+94>bottom) nextPage()
    heading()
    if (!rows.length) rows = [['No matching records']]
    for (const row of rows) {
      const cells = row.map((v,i)=>{
        const item = v && typeof v==='object'
        const text = item ? v.name+'\n'+v.code : String(fmt(v))
        return font(9).splitTextToSize(text,widths[i]-(item?36:10))
      })
      let first = true
      while (cells.some(lines=>lines.length)) {
        if (y+36>bottom) { nextPage(); heading() }
        const count = Math.min(Math.floor((bottom-y-12)/11),Math.max(...cells.map(c=>c.length)))
        const height = Math.max(34,count*11+12)
        for (let i=0;i<cells.length;i++) {
          const item = row[i] && typeof row[i]==='object'
          if (item && first) await drawItem(row[i],positions[i]+14,y+height/2)
          const lines = cells[i].splice(0,count)
          if (lines.length) font(9).text(lines,positions[i]+(item?29:5),y+14)
        }
        first=false
        y+=height
        doc.setDrawColor('#d5dfea').line(margin,y,width-margin,y)
      }
    }
    y+=24
  }
  const has = key=>selection.includes(key)
  if (has('summary')) await table(panels.summary,['Measure','Value','Details'],data.cards.map(row=>row.slice(0,3)))
  if (has('timeline')) {
    const {days,top} = timeline(data,filters,category)
    await table(panels.timeline+' · '+categoryName(category)+' · '+data.interval,
      ['Period start','Stock in','Stock out','Difference','Most out'],
      days.map(d=>[d.date,d.incoming,d.outgoing,d.difference,d.leaders]))
    await table('Top categories',['Category','Units out','Busiest day'],top.map(r=>[r.name,r.units,r.date]))
  }
  if (has('sellers')) {
    await table(panels.sellers,['Type','Units','Share'],data.kinds.map(g=>[kinds[g.kind],g.units,g.share+'%']))
    for (const g of data.kinds) await table((rank==='top'?'Top ':'Lowest ')+kinds[g.kind],
      ['Item','Sold',g.kind==='bundle'?'Can make':'Stock left'],g[rank].map(r=>[r,r.sold,r.stock]))
  }
  if (has('reasons')) {
    for (const side of ['incoming','outgoing']) await table(side==='incoming'?'Stock in':'Stock out',
      ['Reason','Entries','Units','Share'],data[side].map(r=>[r.label,r.entries,r.units,r.share+'%']))
  }
  if (has('health')) await table(panels.health,['Type','Healthy','Low','Out'],
    data.kinds.map(g=>[kinds[g.kind],...g.counts.map((n,i)=>n+' '+stockLabels(g.kind)[i])]))
  if (has('lossDays')) await table(panels.lossDays,['From','To','Damaged','Expired'],data.points.map(p=>[p.date,p.end,p.damaged,p.expired]))
  if (has('lossKinds')) await table(panels.lossKinds,['Kind','Affected','Total items','Damaged','Expired','Damaged most','Expired most'],
    data.types.map(r=>[kinds[r.kind],r.affected,r.total,r.damaged,r.expired,r.topDamaged,r.topExpired]))
  if (has('rating')) await table(panels.rating,['Supplier','From','To','Rating %'],
    data.rows.flatMap(r=>data.points.map((p,i)=>[r.supplier,p.date,p.end,r.series[i]])))
  if (has('needs')) await table(panels.needs,['Priority','Items','Already requested','Still to request'],
    data.needs.map(r=>[r.label,r.total,r.open,r.total-r.open]))
  if (has('table')) {
    const columns = exportCells(data)
    await table(panels.table,Object.values(columns),data.rows.map(row=>Object.keys(columns).map(k=>
      k==='priority'?row.status:k==='name'?row:k==='category'?[row.category || 'Uncategorised',row.subcategory].filter(Boolean).join('\n'):row[k])))
  }
  doc.save('inventory-'+data.tab+'-'+(filters.from || 'start')+'-'+(filters.to || 'latest')+'.pdf')
}
