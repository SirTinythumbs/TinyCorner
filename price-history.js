import {deviceKey} from './lib.js'

// Use a separate file per device so opening the catalog never downloads
// every retailer's full time series. Rows are [UTC milliseconds, USD cents, stock].
export function historyFile(d){
  if(!/^[a-z0-9_-]+$/i.test(d.id))throw Error('Invalid device ID')
  return 'history/'+d.id+'.json'
}

export function recordPrices(previous,d,feeds){
  const model=deviceKey(d)
  const stores=previous?.model===model?{...previous.stores}:{}
  for(const [url,feed] of Object.entries(feeds)){
    const offer=feed?.items?.[d.id]
    if(feed?.failed||!offer||offer.model!==model||!offer.url?.startsWith(url+'products/'))continue
    const time=Date.parse(offer.checked),cents=Math.round(offer.price*100)
    if(!Number.isFinite(time)||!Number.isSafeInteger(cents)||cents<=0||typeof offer.price!=='number')continue
    const points=stores[url]||[]
    if(points.length&&time<=points.at(-1)[0])continue
    stores[url]=[...points,[time,cents,offer.stock]]
  }
  return {model,stores}
}

export function priceSeries(d,records,retailers,disabled,since=0){
  const model=deviceKey(d)
  return retailers.filter(s=>!disabled.has(s.url)).map(store=>{
    const byTime=new Map()
    for(const entry of records){
      if(entry?.model!==model)continue
      for(const point of entry.stores[store.url]||[])if(point[0]>=since)byTime.set(point[0],point)
    }
    const points=[...byTime.values()].sort((a,b)=>a[0]-b[0])
    const available=points.filter(p=>p[2]==='In stock').map(p=>p[1])
    return {...store,points,last:points.at(-1),
      low:available.length?Math.min(...available):null,high:available.length?Math.max(...available):null}
  }).filter(s=>s.points.length)
}
