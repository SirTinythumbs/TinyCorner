import {trackedListing} from './assets/home-stock.js'
import {deviceKey} from './lib.js'

// Use a separate file per device so opening the catalog never downloads
// every retailer's full time series. Rows are [UTC milliseconds, USD cents, stock].
export function historyFile(d){
  if(!/^[a-z0-9_-]+$/i.test(d.id))throw Error('Invalid device ID')
  return 'history/'+d.id+'.json'
}

export function variantKey(offer,v){
  const url=v.url||offer.url
  return url+(/^\d+$/.test(v.id)?'?variant='+v.id:'#option='+encodeURIComponent(v.name))
}

// Compare like-for-like prices within one retailer's series.
// Exclude the current check, failed imports, and unavailable observations.
export function priceDrop(points,offer){
  if(offer.stock!=='In stock'||!Number.isFinite(offer.price)||offer.price<=0)return
  const end=Date.parse(offer.checked),start=end-30*86400000
  const values=(points||[]).filter(([t,c,s])=>t>=start&&t<end&&s==='In stock'&&c>0)
    .map(p=>p[1]).sort((a,b)=>a-b)
  if(values.length<3)return
  const mid=Math.floor(values.length/2)
  const median=values.length%2?values[mid]:Math.round((values[mid-1]+values[mid])/2)
  const cents=Math.round(offer.price*100)
  if(cents<median)return {median,percent:Math.floor(100*(median-cents)/median)}
}

export function annotatePrices(previous,d,feeds){
  const model=deviceKey(d)
  for(const [url,feed] of Object.entries(feeds)){
    const offer=feed?.items?.[d.id]
    if(!offer||offer.failed||offer.model!==model||!trackedListing(d,url,offer.url))continue
    const prior=!feed.failed&&previous?.model===model?previous:null
    offer.drop=priceDrop(prior?.stores?.[url],offer)
    for(const v of offer.options||[]){
      v.drop=priceDrop(prior?.variants?.[variantKey(offer,v)],{...v,checked:offer.checked})
    }
    for(const item of offer.accessories||[]){
      item.drop=priceDrop(prior?.accessories?.[item.url],item)
    }
  }
}

function append(points=[],offer){
  const time=Date.parse(offer.checked),cents=Math.round(offer.price*100)
  if(!Number.isFinite(time)||!Number.isSafeInteger(cents)||cents<=0||typeof offer.price!=='number')return
  if(points.length&&time<=points.at(-1)[0])return
  return [...points,[time,cents,offer.stock]]
}

export function recordPrices(previous,d,feeds){
  const model=deviceKey(d)
  const stores=previous?.model===model?{...previous.stores}:{}
  // Scope the product URL to this handheld. One listing can sell different
  // variants (and prices) for two models.
  const accessories=previous?.model===model?{...previous.accessories}:{}
  const variants=previous?.model===model?{...previous.variants}:{}
  for(const [url,feed] of Object.entries(feeds)){
    const offer=feed?.items?.[d.id]
    if(feed?.failed||!offer||offer.failed||offer.model!==model||!trackedListing(d,url,offer.url))continue
    const next=append(stores[url],offer)
    if(next)stores[url]=next
    for(const v of offer.options||[]){
      const key=variantKey(offer,v)
      if(!key.startsWith(url+'products/'))continue
      const points=append(variants[key],{...v,checked:offer.checked})
      if(points)variants[key]=points
    }
    if(offer.url!==d.url)continue
    for(const item of offer.accessories||[]){
      if(!item.url?.startsWith(url+'products/')||item.url===offer.url)continue
      const points=append(accessories[item.url],item)
      if(points)accessories[item.url]=points
    }
  }
  return {model,stores,accessories,variants}
}

export function priceSeries(d,records,retailers,disabled,since=0,accessory='',variant=''){
  const model=deviceKey(d)
  const target=variant||accessory
  return retailers.filter(s=>!disabled.has(s.url)&&(!target||target.startsWith(s.url+'products/'))).map(store=>{
    const byTime=new Map()
    for(const entry of records){
      if(entry?.model!==model)continue
      const saved=variant?entry.variants?.[variant]:accessory?entry.accessories?.[accessory]:entry.stores[store.url]
      for(const point of saved||[])if(point[0]>=since)byTime.set(point[0],point)
    }
    const points=[...byTime.values()].sort((a,b)=>a[0]-b[0])
    const available=points.filter(p=>p[2]==='In stock').map(p=>p[1])
    return {...store,points,last:points.at(-1),
      low:available.length?Math.min(...available):null,high:available.length?Math.max(...available):null}
  }).filter(s=>s.points.length)
}
