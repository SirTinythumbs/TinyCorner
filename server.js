import http from 'node:http'
import https from 'node:https'
import {lookup} from 'node:dns/promises'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {safeUrl} from './lib.js'
import {parseFeed, discover, offers, readScore} from './scripts/parse.js'

const data = JSON.parse(await readFile(new URL('./data/devices.json',import.meta.url)))
const port=Number(process.env.PORT || (process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port')+1] : 4317))
const hosts=new Set(data.map(d=>new URL(d.url).hostname))
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.ttf':'font/ttf','.svg':'image/svg+xml','.txt':'text/plain'}
const cache=new Map()
const blocked=/^(?:0|10|127|22[4-9]|23\d|24\d|25[0-5])\.|^(?:100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|169\.254|172\.(?:1[6-9]|2\d|3[01])|192\.(?:0\.(?:0|2)|88|168)|198\.(?:1[89]|51\.100)|203\.0\.113)\./
async function download(raw, redirects=3) {
  const url=new URL(safeUrl(raw))
  const {address}=await lookup(url.hostname,{family:4})
  if(blocked.test(address))throw Error('Public websites only.')
  const response=await new Promise((resolve,reject)=>{
    const req=https.get(url,{
      agent:false,family:4,lookup:(_host,_opts,done)=>done(null,address,4),
      headers:{'User-Agent':'TinyThumbs/1.0 (personal handheld catalog)','Accept-Encoding':'identity'},
      signal:AbortSignal.timeout(12000)
    },resolve)
    req.on('error',reject)
  })
  if(response.statusCode!==200){
    response.resume()
    if(redirects && [301,302,303,307,308].includes(response.statusCode)&&response.headers.location)
      return download(new URL(response.headers.location,url).href,redirects-1)
    throw Error('Website returned '+response.statusCode)
  }
  const chunks=[]
  let total=0
  for await(const chunk of response){
    total+=chunk.length
    if(total>8*1024*1024)throw Error('Response too large.')
    chunks.push(chunk)
  }
  return {body:Buffer.concat(chunks).toString('utf8'),url:url.href}
}
async function api(path,params){
  if(path==='/api/stock'){
    const host=params.get('host')
    if(!hosts.has(host))throw Error('Unknown store')
    const {body}=await download('https://'+host+'/products.json?limit=250')
    return offers(JSON.parse(body),data.filter(d=>new URL(d.url).hostname===host))
  }
  if(!['/api/feed','/api/rating'].includes(path))throw Error('Unknown request')
  let {body,url}=await download(params.get('url'))
  if(path==='/api/rating')return {score:readScore(body)}
  const feed=discover(body,url)
  if(!feed)throw Error('No feed found')
  if(feed!==url)({body,url}=await download(feed))
  return {feed,items:parseFeed(body,url)}
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; img-src 'self' data: https:; connect-src 'self' https://raw.githubusercontent.com")
  if(!['127.0.0.1','localhost','[::1]'].includes(req.headers.host?.replace(/:\d+$/,'')) || !['GET','HEAD'].includes(req.method)){
    res.writeHead(403).end();return
  }
  const url=new URL(req.url,'http://localhost')
  let path=url.pathname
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
  if(!/^\/(?:(?:assets|data)\/(?:devices\/)?[\w.-]+|index\.html|lib\.js|app\.js|style\.css)$/.test(path) || !types[extname(path)]){
    res.writeHead(404).end();return
  }
  try{
    const body=await readFile(new URL('.'+path,import.meta.url))
    res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':path.startsWith('/assets/')?'public, max-age=86400':'no-cache'})
    res.end(body)
  }catch{res.writeHead(404).end()}
})
server.listen(port,'127.0.0.1',()=>console.log('TinyThumbs is ready at http://127.0.0.1:'+port))
