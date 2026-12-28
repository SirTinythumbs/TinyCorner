import {safeUrl} from '../lib.js'

const chars = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',rsquo:'’',lsquo:'‘',ndash:'–',mdash:'—',hellip:'…'}
function decode(s){
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/ig,(m,n)=>{
    if(n[0]!=='#')return chars[n]??m
    const cp=n[1]==='x'?parseInt(n.slice(2),16):Number(n.slice(1))
    return cp>=0 && cp<=1114111?String.fromCodePoint(cp):''
  })
}
function field(xml,tag) {
  const raw = xml.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+tag+'>','i'))?.[1]||''
  return decode(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim()
}
export function readScore(body) {
  const found = body.match(/class="cb-tbl-value">([\d.]+)</)?.[1] ||
    body.match(/class="score">[^<]*(?:<[^>]+>[^<]*){1,3}<span class="value accent">([\d.]+)<\/span>\/<span class="best">10</)?.[1]
  if(found && Number(found)<=10) return Number(found)
  const getRating = obj=>{
    if(!obj||typeof obj!=='object')return null
    const r=obj.reviewRating
    if(r && r.ratingValue!=null && r.bestRating>0 && +r.ratingValue>=0 && +r.ratingValue<=+r.bestRating)
      return Math.round(1000*r.ratingValue/r.bestRating)/100
    for(const val of [obj['@graph'],obj.review, obj.mainEntity, Array.isArray(obj)?obj[0]:null]){
      if(!val)continue
      for(const item of [val].flat()){
        const score=getRating(item)
        if(score!=null)return score
      }
    }
    return null
  }
  for(const [,json] of body.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{const score=getRating(JSON.parse(json));if(score!=null)return score}catch{}
  }
  return null
}
export function parseFeed(xml,base){
  const entries=xml.match(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1>/gi)
  if(!entries)throw Error('No RSS or Atom entries found.')
  const items=[]
  for(const entry of entries.slice(0,45)){
    const title=field(entry,'title').slice(0,220)
    const atomLink=entry.match(/<link\b(?=[^>]*href=)(?![^>]*rel=["'](?:self|enclosure)["'])[^>]*href=["']([^"']+)/i)?.[1]
    const link=field(entry,'link')||decode(atomLink||'')||field(entry,'guid')
    const date=Date.parse(field(entry,'pubDate')||field(entry,'published')||field(entry,'updated')||field(entry,'dc:date'))
    if(!title||!link||!Number.isFinite(date))continue
    try{
      const url=safeUrl(new URL(link,base).href)
      if(url)items.push({title,url,date:new Date(date).toISOString(),score:readScore(entry)})
    } catch {}
  }
  if(!items.length)throw Error('No dated entries with public HTTPS links found.')
  return items
}
export function discover(body,base) {
  if(/<(?:rss|feed|rdf:RDF)\b/i.test(body.slice(0,1400)))return base
  if(/(^|\.)youtube\.com$/.test(new URL(base).hostname)){
    const channel=body.match(/"externalId":"(UC[\w-]{22})"/)?.[1] || body.match(/channel_id=(UC[\w-]{22})/)?.[1]
    if(channel)return 'https://www.youtube.com/feeds/videos.xml?channel_id='+channel
  }
  for(const [tag] of body.matchAll(/<link\b[^>]*>/gi)){
    if(!/application\/(?:rss|atom)\+xml/i.test(tag))continue
    const href=tag.match(/\bhref=["']([^"']+)["']/i)?.[1]
    if(href)return safeUrl(new URL(decode(href),base).href)
  }
  return ''
}
export function offers(json,devices) {
  if(!Array.isArray(json.products))throw Error('No product feed.')
  const results={}
  for(const device of devices){
    const item=json.products.find(p=>device.url.endsWith('/'+p.handle))
    if(!item?.variants?.length || item.variants.some(v=>typeof v.available!=='boolean'))continue
    const live=item.variants.filter(v=>v.available)
    const price=Math.min(...(live.length?live:item.variants).map(v=>Number(v.price)))
    if(!Number.isFinite(price)||price<=0)continue
    const stock=!live.length?'Sold out':/pre[- ]?order|pre[- ]?sale/i.test(item.title)?'Pre-order':
      live.every(v=>v.inventory_policy==='continue' && v.inventory_quantity<=0)?'Backorder':'In stock'
    results[device.id]={stock,price,checked:new Date().toISOString()}
  }
  return results
}
