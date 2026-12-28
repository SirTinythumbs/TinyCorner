// Produce the static Pages feed. A failed publisher leaves its last good copy intact.
import {readFile,writeFile} from 'node:fs/promises'
import {defaults,announced,deviceKey,discoverDevices,reviewMatch,safeUrl,isNewListing,combine,sourceList} from '../lib.js'
import {parseFeed,offers,readScore,discover} from './parse.js'
import {download} from './download.js'

const read=async path=>JSON.parse(await readFile(path,'utf8'))
const shared=await read('data/overrides.json')
const base=combine(await read('data/devices.json'),[],shared.edits,[])
const publishers=sourceList(shared.sources??defaults).filter(s=>s.active)
const prev=await read('latest.json').catch(()=>({}))
const news={}, checks={}, addresses={}, stock=prev.stock||{}, ratings=prev.ratings||{}
const seed=await read('data/news.json')
for(const s of publishers){
  addresses[s.id]=s.feed||s.url
  const bundled=defaults.find(d=>d.id===s.id)?.feed===addresses[s.id]
  if((prev.addresses?.[s.id]??(bundled?s.feed:null))===addresses[s.id]){
    news[s.id]=prev.news?.[s.id]??(bundled?seed[s.id]:[])??[]
    if(prev.checks?.[s.id])checks[s.id]=prev.checks[s.id]
  }
}
const extra=new Map((prev.extra||[]).filter(d=>isNewListing(d,base)).map(d=>[deviceKey(d),d]))
const now=new Date().toISOString()
async function load(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(18000),headers:{'User-Agent':'TinyThumbs/1.0 (https://github.com/SirTinythumbs/TinyCorner)'}})
  if(!r.ok)throw Error('HTTP '+r.status)
  return r.text()
}
async function refreshPublisher(s){
  try{
    const {body,url}=await download(s.feed||s.url)
    const feed=discover(body,url)
    if(!feed)return
    const fresh=parseFeed(feed===url?body:(await download(feed)).body,feed)
    const dedup=new Map()
    for(const item of [...fresh,...news[s.id]||[]])if(!dedup.has(item.url))dedup.set(item.url,item)
    news[s.id]=[...dedup.values()].slice(0,90)
    checks[s.id]=now
    for(const d of discoverDevices(fresh.map(a=>({...a,source:s.id})),[...base,...extra.values()]))extra.set(deviceKey(d),d)
    for(const a of fresh){
      if(!reviewMatch(a.title,[...base,...extra.values()])||ratings[a.url]||new URL(a.url).hostname!==new URL(s.url).hostname||s.url.includes('youtube.com'))continue
      try{
        const score=a.score??readScore((await download(a.url)).body)
        if(score!=null)ratings[a.url]={score,checked:Date.now()}
      }catch{console.warn('Rating unavailable for',s.name)}
    }
  }catch{console.warn('Feed unavailable',s.id)}
}
for(let i=0;i<publishers.length;i+=4)await Promise.all(publishers.slice(i,i+4).map(refreshPublisher))
const makers=['www.goretroid.com','www.ayntec.com','anbernic.com','www.trimuistore.com','powkiddy.com','mangmi.com','shop.ayaneo.com','shop.magicx.team']
for(const host of new Set(base.map(d=>new URL(d.url).hostname).filter(h=>makers.includes(h)||['www.keepretro.com','www.whatgeek.com','www.litnxt.com'].includes(h)))){
  try{
    const data=JSON.parse(await load('https://'+host+'/products.json?limit=250'))
    if(makers.includes(host)){
      for(const p of data.products){
        if(!/^[a-z0-9-]+$/.test(p.handle)||!p.variants?.length)continue
        const model=announced(p.title,true)
        if(!model)continue
        const url='https://'+host+'/products/'+p.handle
        if(!isNewListing({...model,url},base))continue
        const previous=extra.get(deviceKey(model))||[...extra.values()].find(d=>d.url===url)
        if(previous)extra.delete(deviceKey(previous))
        const d={...model,id:'auto-'+deviceKey(model),url,image:safeUrl(p.images?.[0]?.src),
          firstSeen:previous?.firstSeen||previous?.checked||p.published_at||now,
          price:null,stock:'Check store',chip:'Unknown',os:'Unknown',form:'Unknown',screen:[],panel:'Unknown',checked:now,reviews:[],discovered:true}
        extra.set(deviceKey(d),d)
      }
    }
    const rows=[...base,...extra.values()].filter(d=>new URL(d.url).hostname===host)
    Object.assign(stock,offers(data,rows))
  }catch(e){console.warn(host,e.message)}
  await new Promise(resolve=>setTimeout(resolve,2200))
}
if(!Object.values(checks).includes(now))console.warn('No feeds refreshed. Preserving matching snapshots.')
for(const id of Object.keys(stock))if(!base.some(d=>d.id===id)&&![...extra.values()].some(d=>d.id===id))delete stock[id]
await writeFile('latest.json',JSON.stringify({news,stock,ratings,checks,addresses,extra:[...extra.values()],updated:now})+'\n')
console.log('Refreshed',Object.values(checks).filter(t=>t===now).length,'feeds and',Object.keys(stock).length,'offers.',extra.size,'new handhelds tracked.')

