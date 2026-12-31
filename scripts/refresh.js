// Produce the static Pages feed. A failed publisher leaves its last good copy intact.
import {readFile,writeFile} from 'node:fs/promises'
import {withAutomaticReviews,usesFeed,defaults,announced,deviceKey,discoverDevices,reviewMatch,safeUrl,isNewListing,combine,sourceList,retailerList} from '../lib.js'
import {parseFeed,offers,readScore,discover} from './parse.js'
import {download} from './download.js'
import {fillThumbnails} from './community-thumbnails.js'
import {accessoryMakers,defaultStores,makers} from '../shopping.js'
import {loadStore,storeSnapshot} from './shopping.js'
import {accessories} from './accessories.js'
import {accessoryReviewMatch} from '../assets/accessory-catalog.js'
import {saveHistory} from './price-history.js'
import {steamSnapshot,addHomeOffers} from './home-inventory.js'
import {steamStore} from '../assets/home-stock.js'
import {homeModels} from '../assets/home-consoles.js'
import {inferChip,withChip} from '../benchmarks.js'
import {refreshBenchmarks,productChip} from './benchmarks.js'

const read=async path=>JSON.parse(await readFile(path,'utf8'))
const shared=await read('data/overrides.json')
const systems=homeModels(shared)
const {products:accessoryModels}=await read('data/accessories.json')
const base=combine(await read('data/devices.json'),[],shared.edits,[])
const publishers=sourceList(shared.sources??defaults).filter(s=>s.active)
const feedsToRefresh=publishers.filter(usesFeed)
const prev=await read('latest.json').catch(()=>({}))
const news={}, checks={}, addresses={}, stock=prev.stock||{}, ratings=prev.ratings||{}
const seed=await read('data/news.json')
const chipHints={}
for(const d of base){
  if(d.chip==='Unknown'&&withChip(d,prev.chipHints).chip!=='Unknown'&&prev.chipHints?.[d.id])
    chipHints[d.id]=prev.chipHints[d.id]
}
for(const s of feedsToRefresh){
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
  const r=await fetch(url,{signal:AbortSignal.timeout(18000),headers:{'User-Agent':'Tinythumbs/1.0 (https://github.com/SirTinythumbs/TinyCorner)'}})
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
    for(const d of discoverDevices(fresh.map(a=>({...a,source:s.id})),[...base,...extra.values()])){
      d.chip=inferChip(fresh.find(a=>a.url===d.url)?.title)||'Unknown'
      extra.set(deviceKey(d),d)
    }
    const reviewed=[...base,...extra.values(),...systems.filter(d=>!d.launchPrice)]
    for(const a of fresh){
      if(ratings[a.url]||new URL(a.url).hostname!==new URL(s.url).hostname||s.url.includes('youtube.com'))continue
      if(!reviewMatch(a.title,reviewed)&&!accessoryReviewMatch(a.title,accessoryModels))continue
      try{
        const score=a.score??readScore((await download(a.url)).body)
        if(score!=null)ratings[a.url]={score,checked:Date.now()}
      }catch{console.warn('Rating unavailable for',s.name)}
    }
  }catch{console.warn('Feed unavailable',s.id)}
}
// Curated hardware articles can be older than their publisher's RSS window.
const reviewChecks={...prev.reviewChecks}
const articles=[...systems,...accessoryModels].flatMap(d=>d.reviews).filter(r=>!r.url.includes('youtube.com')&&!ratings[r.url]&&
  !(Date.parse(now)-Date.parse(reviewChecks[r.url])<86400000))
for(let i=0;i<articles.length;i+=3)await Promise.all(articles.slice(i,i+3).map(async({url})=>{
  reviewChecks[url]=now
  try{
    const score=readScore((await download(url)).body)
    if(score!=null)ratings[url]={score,checked:Date.now()}
  }catch{console.warn('No rating available for',url)}
}))
for(let i=0;i<feedsToRefresh.length;i+=4)await Promise.all(feedsToRefresh.slice(i,i+4).map(refreshPublisher))
const thumbnails=fillThumbnails(news,feedsToRefresh,{
  previous:prev.news,cache:await read('data/community-thumbnails.json').catch(()=>({}))
}).catch(error=>console.warn('Community thumbnail lookup failed:',error.message))
const stores=retailerList(shared.retailers??defaultStores).filter(s=>s.url!==steamStore.url)
const feeds=new Map()
async function inventory({url:root}){
  const host=new URL(root).hostname
  try{
    const data=await loadStore(root,load)
    if(Object.hasOwn(makers,host)){
      for(const p of data.products){
        if(!/^[a-z0-9-]+$/.test(p.handle)||!p.variants?.length)continue
        const url='https://'+host+'/products/'+p.handle
        const known=base.find(d=>d.url===url&&d.chip==='Unknown')
        if(known){
          const chip=productChip(p)
          if(chip)chipHints[known.id]={chip,url,model:known.brand+' '+known.name}
        }
        if(accessories.test(p.title))continue
        const model=announced(p.title,true)
        if(!model)continue
        if(!isNewListing({...model,url},[...base,...systems,...accessoryModels]))continue
        const previous=extra.get(deviceKey(model))||[...extra.values()].find(d=>d.url===url)
        if(previous)extra.delete(deviceKey(previous))
        const chip=productChip(p)||previous?.chip||'Unknown'
        const d={...model,id:'auto-'+deviceKey(model),url,image:safeUrl(p.images?.[0]?.src),
          firstSeen:previous?.firstSeen||previous?.checked||p.published_at||now,
          price:null,stock:'Check store',chip,os:'Unknown',form:'Unknown',screen:[],panel:'Unknown',checked:now,reviews:[],discovered:true}
        extra.set(deviceKey(d),d)
      }
    }
    const rows=[...base,...extra.values()].filter(d=>new URL(d.url).hostname===host)
    Object.assign(stock,offers(data,rows))
    feeds.set(root,{partial:data.partial,products:data.products.map(({handle,title,variants,body_html,images})=>({
      handle,title,variants,...(Object.hasOwn(makers,host)||Object.hasOwn(accessoryMakers,host)?{body_html,images}:{})
    }))})
  }catch(e){console.warn(host,e.message)}
}
// Shopping preferences do not disable automatic manufacturer announcements.
const inventoryStores=[...stores,...defaultStores.filter(s=>Object.hasOwn(makers,new URL(s.url).hostname)&&!stores.some(r=>r.url===s.url))]
for(let i=0;i<inventoryStores.length;i+=4)await Promise.all(inventoryStores.slice(i,i+4).map(inventory))
if(!Object.values(checks).includes(now))console.warn('No feeds refreshed. Preserving matching snapshots.')
for(const id of Object.keys(stock))if(!base.some(d=>d.id===id)&&![...extra.values()].some(d=>d.id===id))delete stock[id]
const catalog=combine(base,[...extra.values()],shared.edits,shared.removed)
  .filter(d=>!d.source||publishers.some(s=>s.id===d.source))
  .map(d=>withChip(d,chipHints))
const shopping=Object.fromEntries(stores.map(({url})=>{
  const feed=feeds.get(url),previous=prev.shopping?.[url]
  const snapshot=storeSnapshot(url,feed,catalog,previous,now,accessoryModels)
  return [url,addHomeOffers(url,feed,snapshot,previous,systems)]
}))
const steam=await steamSnapshot(load,prev.shopping?.[steamStore.url],now,systems)
shopping[steamStore.url]=steam
if(steam.failed)console.warn('Steam Machine inventory check failed')
await saveHistory([...catalog,...systems,...accessoryModels],shopping,await read('data/price-seed.json'))
let benchmarks=prev.benchmarks||{}
try{
  benchmarks=await refreshBenchmarks([...catalog,...systems],benchmarks)
  console.log('Benchmark cache:',Object.keys(benchmarks).length,'entries')
}catch{console.warn('Benchmark refresh failed. Keeping previous results.')}
console.log('Community article thumbnail lookups:',await thumbnails)
await writeFile('latest.json',JSON.stringify({news,stock,shopping,ratings,reviewChecks,checks,addresses,extra:[...extra.values()].map(withAutomaticReviews),benchmarks,chipHints,updated:now})+'\n')
console.log('Refreshed',Object.values(checks).filter(t=>t===now).length,'feeds and',Object.keys(stock).length,'offers.',extra.size,'new handhelds tracked.')

