import {defaults,safeUrl,videoPreview} from '../lib.js'

// Only narrow the bundled general-interest feeds. A valid feed can have a
// quiet week with no handheld stories, so filter after validating the XML.
const generalFeeds=new Set(defaults.filter(s=>
  ['gba','pg','stuff','tsa','nbc','snr','eta','mlp','pandory',
    'held','telepolis','pocg','julsa','ubr','gtg','tomshwit','cbloq','wired'].includes(s.id)
).map(s=>s.feed))
const handheldTopic=/handheld|hand-held|retro gaming|retroarch|emulat|anbernic|retroid|trimui|miyoo|powkiddy|magicx|mangmi|ayaneo|konkr|\bayn\b|\brg\s*\d|steam deck|rog (?:xbox )?ally|legion go|game boy|pocket (?:flip|duo|mini|classic|\d)|muos|knulli|rocknix|evercade|modretro|analogue pocket|super pocket|r36s|armsx2|ppsspp|retro konsol|konsol[aey] (?:retro|przenośn)|console[s]? portabl[ei]|console portatil[ei]|retrogaming|msi claw/i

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
  // Steam Deck HQ exposes its hardware verdict in the accessible star label.
  const hardware=body.match(/class="hardware-review-score__stars"[^>]*aria-label="[^"]*equivalent to (\d+(?:\.\d+)?) out of 10 points"/)
  if(hardware && +hardware[1]<=10)return +hardware[1]
  // RetroResolve uses Jetpack review microdata. Avoid ambiguous multi-product lists.
  const blocks=body.match(/<div class="wp-block-jetpack-rating-star"[^>]*itemprop="reviewRating"[^>]*>[\s\S]*?<\/div>/g)
  if(blocks?.length===1){
    const value=blocks[0].match(/itemprop="ratingValue"[^>]*content="(\d+(?:\.\d+)?)"/)?.[1]
    const best=blocks[0].match(/itemprop="bestRating"[^>]*content="(\d+(?:\.\d+)?)"/)?.[1]
    return getRating({reviewRating:{ratingValue:value,bestRating:best}})
  }
  return null
}
// Keep previously declined ratings out of automated imports, even when a
// publisher resurfaces an old review with tracking parameters.
const excludedReviews=new Set([
  'heldgames.com/reviews/anbernic-rg-55g1',
  'heldgames.com/reviews/anbernic-rg477v',
  'telepolis.pl/artykuly/testy-sprzetu/anbernic-rg35xx-test-recenzja-opinie',
  'timeextension.com/reviews/anbernic-rg35xx-looks-like-a-game-boy-but-does-a-lot-more'
])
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
      if(!url)continue
      const item={title,url,date:new Date(date).toISOString(),score:readScore(entry)}
      const poster=entry.match(/<media:thumbnail\b[^>]*?\surl\s*=\s*["']([^"']+)["']/i)?.[1]
      const video=videoPreview(url)
      if(video){
        const views=entry.match(/<media:statistics\b[^>]*\sviews\s*=\s*["'](\d+)["']/i)?.[1]
        if(Number.isSafeInteger(Number(views)))item.views=Number(views)
      }
      if(!video){
        const summary=(field(entry,'description')||field(entry,'summary')).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()
        if(summary&&summary!==title)item.summary=summary.length>420?summary.slice(0,419)+'…':summary
      }
      const comments=field(entry,'slash:comments')
      if(/^\d+$/.test(comments)&&Number.isSafeInteger(Number(comments)))item.comments=Number(comments)
      if(poster&&video?.thumbnail===''){
        const thumbnail=safeUrl(decode(poster))
        if(thumbnail)item.thumbnail=thumbnail
      }
      items.push(item)
    } catch {}
  }
  if(!items.length)throw Error('No dated entries with public HTTPS links found.')
  return items.filter(item=>{
    const link=new URL(item.url)
    const host=link.hostname.replace(/^www\./,'')
    if(excludedReviews.has(host+link.pathname.replace(/\/$/,'')))return false
    // Geek to Geek appends RSS tags to existing catalog links.
    if(host==='geektogeekmedia.com'){
      for(const key of ['utm_source','utm_medium','utm_campaign'])link.searchParams.delete(key)
      item.url=link.href
    }
    return !generalFeeds.has(base)||handheldTopic.test(item.title)
  })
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
