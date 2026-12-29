import {defaults, usesFeed, safeUrl, sourceList} from '../../../lib.js'
import {discover, parseFeed} from '../../../scripts/parse.js'

// Only fetch owner-selected HTTPS publishers. Check every redirect and discovered
// link separately. Never send GitHub or Supabase credentials to a publisher.
function publisherURL(raw) {
  const url=new URL(safeUrl(raw))
  if(!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname)||
    /\.(?:internal|localhost|local|lan|home|invalid|test|arpa)$/i.test(url.hostname))
    throw Error('Expected a public website')
  return url
}
async function readPage(raw,signal,redirects=3){
  const url=publisherURL(raw)
  const res=await fetch(url,{redirect:'manual',signal,credentials:'omit',
    headers:{'User-Agent':'Tinythumbs/1.0 (https://github.com/SirTinythumbs/TinyCorner)'}})
  if(!res.ok){
    await res.body?.cancel()
    const to=res.headers.get('location')
    if(redirects&&res.status>=300&&res.status<400&&to)
      return readPage(new URL(to,url).href,signal,redirects-1)
    throw Error('Feed unavailable')
  }
  const decoder=new TextDecoder()
  let body='',size=0
  for await (const part of res.body){
    size+=part.length
    if(size>3*1024*1024)throw Error('Feed too large')
    body+=decoder.decode(part,{stream:true})
  }
  return {body:body+decoder.decode(),url:url.href}
}
export async function preview(source,read=readPage){
  const address=source.feed||source.url, signal=AbortSignal.timeout(9000)
  let {body,url}=await read(address,signal)
  const feed=discover(body,url)
  if(!feed)throw Error('No feed found')
  if(feed!==url)({body,url}=await read(feed,signal))
  const items=parseFeed(body,url).slice(0,30)
  return {address,checked:new Date().toISOString(),items}
}
export function planFeeds(catalog,existing={}){
  const feeds={},missing=[]
  for(const s of sourceList(catalog.sources??defaults)){
    if(!s.active||!usesFeed(s))continue
    const address=s.feed||s.url
    if(defaults.some(d=>d.id===s.id&&d.feed===address))continue
    const old=existing[s.id]
    if(old?.address===address&&Date.now()-Date.parse(old.checked)<1800000)feeds[s.id]=old
    else missing.push(s)
  }
  return {feeds,missing}
}
