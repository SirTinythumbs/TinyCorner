import http from 'node:http'
import {snesGames} from './assets/snes-games.js'
import {download} from './scripts/download.js'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {combine,isNewListing,safeUrl,deviceKey,sourceList,defaults} from './lib.js'
import {articleIndex} from './supabase/functions/reader/index.js'
import {marketClient} from './supabase/functions/market/providers.js'
import {parseFeed, discover, offers, readScore} from './scripts/parse.js'
import {loadStore,storeSnapshot} from './scripts/shopping.js'
import {thumbnailReview} from './scripts/thumbnail-review.js'
import {homeModels} from './assets/home-consoles.js'
import {steamStore} from './assets/home-stock.js'
import {steamSnapshot,addHomeOffers} from './scripts/home-inventory.js'

const data = JSON.parse(await readFile(new URL('./data/devices.json',import.meta.url)))
const {products:accessories}=JSON.parse(await readFile(new URL('./data/accessories.json',import.meta.url)))
const {extra=[],news}=JSON.parse(await readFile(new URL('./latest.json',import.meta.url)).catch(()=>'{}'))
const {edits,removed,sources}=JSON.parse(await readFile(new URL('./data/overrides.json',import.meta.url)))
const publishers=sourceList(sources??defaults)
const seed=JSON.parse(await readFile(new URL('./data/news.json',import.meta.url)))
const readable=new Set([...articleIndex(seed,publishers),...articleIndex(news,publishers)])
const systems=homeModels({edits,removed})
const catalog=combine(data,extra.filter(d=>isNewListing(d,data)),edits,removed)
const review=thumbnailReview(catalog.filter(d=>safeUrl(d.image)||data.some(item=>item.id===d.id)),
  new URL('./thumbnail-redo.json',import.meta.url))
const port=Number(process.env.PORT || (process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port')+1] : 4317))
const hosts=new Set([...data,...accessories].map(d=>new URL(d.url).hostname))
const types={'.png':'image/png','.jpg':'image/jpeg','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.ttf':'font/ttf','.svg':'image/svg+xml','.txt':'text/plain'}
const cartridges=new Set(snesGames.map(game=>'/assets/'+game.rom))
const cache=new Map()
const market=marketClient(name=>process.env[name],fetch,{sandbox:process.env.EBAY_ENV==='sandbox'})
async function api(path,params){
  if(path==='/api/reader'){
    const url=safeUrl(params.get('url'))
    if(!readable.has(url))throw Error('Unknown story')
    return {html:(await download(url,0)).body}
  }
  if(path==='/api/market'){
    const source=params.get('source')
    const available=[...catalog,...systems,...accessories]
    const device=available.find(d=>d.id===params.get('id')&&deviceKey(d)===params.get('model'))
    if(!device||!market.configured(source))return {status:'unconfigured'}
    return market.lookup(source,device,available)
  }
  if(path==='/api/stock'){
    const host=params.get('host')
    const load=async path=>{
      const r=await fetch(path,{signal:AbortSignal.timeout(12000)})
      if(!r.ok)throw Error('No store data')
      return r.text()
    }
    const checked=new Date().toISOString()
    if(host===new URL(steamStore.url).hostname){
      const shopping=await steamSnapshot(load,null,checked,systems)
      if(shopping.failed)throw Error('Steam inventory unavailable')
      return {stock:{},shopping}
    }
    if(!hosts.has(host))throw Error('Unknown store')
    const url='https://'+host+'/'
    const feed=await loadStore(url,load)
    return {stock:offers(feed,data.filter(d=>new URL(d.url).hostname===host)),
      shopping:addHomeOffers(url,feed,storeSnapshot(url,feed,catalog,null,checked,accessories),null,systems)}
  }
  if(!['/api/feed','/api/rating'].includes(path))throw Error('Unknown request')
  let {body,url}=await download(params.get('url'))
  if(path==='/api/rating')return {score:readScore(body)}
  const feed=discover(body,url)
  if(!feed)throw Error('No feed found')
  if(feed!==url)({body,url}=await download(feed))
  const items=parseFeed(body,url)
  const source=publishers.find(s=>(s.feed||s.url)===params.get('url'))
  if(source)for(const article of articleIndex({[source.id]:items},[source]))readable.add(article)
  return {feed,items}
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://www.youtube.com/iframe_api https://www.youtube.com/s/player/; object-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; frame-src 'self' https://sirtinythumbs.github.io https://www.youtube.com https://www.eccothedolphin.com https://www.hankgreen.com https://www.addictinggames.com https://www.gameflare.com; img-src 'self' data: https:; connect-src 'self' https://en.wikipedia.org https://raw.githubusercontent.com https://api.github.com https://oarsrcmxwwdxeawkiidq.supabase.co")
  if(!['127.0.0.1','localhost','[::1]'].includes(req.headers.host?.replace(/:\d+$/,''))){
    res.writeHead(403).end();return
  }
  const url=new URL(req.url,'http://localhost')
  let path=url.pathname
  if(path==='/api/thumbnail-review')return review(req,res,url.searchParams)
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return}
  if(path.startsWith('/api/')){
    if(req.headers['x-tinythumbs']!=='1'){res.writeHead(403).end();return}
    res.setHeader('Content-Type','application/json')
    const key=url.href
    let record=cache.get(key)
    if(!record||record.expires<Date.now()){
      if(cache.size>350)cache.delete(cache.keys().next().value)
      record={expires:Date.now()+(path==='/api/feed'?600000:3600000),result:api(path,url.searchParams)}
      cache.set(key,record)
    }
    try{res.end(JSON.stringify(await record.result))}
    catch{record.expires=Math.min(record.expires,Date.now()+60000);res.writeHead(502).end('{"error":"Could not refresh this source."}')}
    return
  }
  if(path==='/')path='/index.html'
  // Only the isolated emulator document can be framed by the local site.
  if(path==='/assets/snes.html')res.setHeader('Content-Security-Policy',"frame-ancestors 'self'")
  const cartridge=cartridges.has(path)
  if(path==='/thumbnails')path='/thumbnail-review.html'
  else if(!/^\/(?:(?:assets|data)\/(?:devices\/)?[\w.-]+|index\.html|lib\.js|live\.js|publisher\.js|benchmarks\.js|app\.js|info\.js|inventory\.js|shopping\.js|price-history\.js|style\.css)$/.test(path) || (!types[extname(path)]&&!cartridge)){
    res.writeHead(404).end();return
  }
  try{
    const body=await readFile(new URL('.'+path,import.meta.url))
    res.writeHead(200,{'Content-Type':cartridge?'application/octet-stream':types[extname(path)],'Cache-Control':path.startsWith('/assets/')&&!cartridge&&path!=='/assets/snes.html'?'public, max-age=86400':'no-cache'})
    res.end(body)
  }catch{res.writeHead(404).end()}
})
server.listen(port,'127.0.0.1',()=>console.log('Tinythumbs is ready at http://127.0.0.1:'+port))
