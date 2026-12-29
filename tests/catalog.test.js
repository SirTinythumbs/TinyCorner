import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, existsSync} from 'node:fs'
import {aggregate, combine, defaults, usesFeed, sourceList, reviewMatch, category, safeUrl} from '../lib.js'
import {readScore, discover, parseFeed, offers} from '../scripts/parse.js'

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)))
const devices=read('devices')

test('every device has a photo, store and coverage from known sources',()=>{
  const ids=new Set()
  const masks=read('photos'),credits=read('credits')
  for (const d of devices) {
    assert(!ids.has(d.id))
    ids.add(d.id)
    assert(safeUrl(d.url))
    assert(d.price>0)
    assert(d.screen.length>0&&d.screen.every(n=>n>0))
    assert(existsSync(new URL('../assets/devices/'+d.id+'.webp',import.meta.url)))
    assert(safeUrl(credits[d.id])&&masks[d.id][5].startsWith('M'))
    assert(d.reviews.length>0)
    assert.equal(new Set(d.reviews.map(r=>r.url)).size,d.reviews.length)
    for(const r of d.reviews){
      assert(defaults.some(s=>s.id===r.source))
      assert(safeUrl(r.url))
      assert(r.score==null||r.score>=0&&r.score<=10)
    }
  }
  assert(devices.some(d=>d.name==='Pocket Duo'&&d.screen.length===2))
  assert(devices.some(d=>d.name==='Thor'&&d.screen.length===2))
})
test('numeric reviews count equally and unscored videos do not lower the mean',()=>{
  assert.deepEqual(aggregate([{score:9},{score:8.5},{score:null},{}]),{count:2,score:8.8})
  assert.deepEqual(aggregate([{},{}]),{count:0,score:null})
  assert.deepEqual(aggregate([{score:0}]),{count:1,score:0})
})
test('source list round-trips and rejects duplicate and invalid entries',()=>{
  assert.deepEqual(sourceList(JSON.parse(JSON.stringify(defaults))),defaults)
  assert.throws(()=>sourceList([...defaults,defaults[0]]))
  for(const url of ['javascript:alert(0)','file://test.com/test','http://localhost','https://name:pwd@site.test']){
    assert.throws(()=>sourceList([{...defaults[0],url}]))
  }
})
test('uses the editorial rating instead of comments, star counts or subratings',()=>{
  assert.equal(readScore('<div class="cb-tbl-value">9.4</div>'),9.4)
  assert.equal(readScore('<p class="score"><span class="accent">Great</span> <span class="value accent">8</span>/<span class="best">10</span>'),8)
  assert.equal(readScore('<script type="application/ld+json">{"review":{"reviewRating":{"ratingValue":4.6,"bestRating":5}}}</script>'),9.2)
  assert.equal(readScore('<script type="application/ld+json">{"aggregateRating":{"ratingValue":2,"bestRating":5}}</script>'),null)
  assert.equal(readScore('10/10 display, no overall rating'),null)
})
test('hardware verdicts and Jetpack review blocks require an explicit scale',()=>{
  const hardware='<div class="hardware-review-score__stars" role="img" aria-label="9 out of 10 stars, equivalent to 9 out of 10 points">'
  const jetpack='<div class="wp-block-jetpack-rating-star" itemprop="reviewRating"><span itemprop="bestRating" content="5"></span><span itemprop="ratingValue" class="screen-reader-text" content="4.5"></span></div>'
  assert.equal(readScore(hardware),9)
  assert.equal(readScore(hardware.replace('9 out of 10 points','11 out of 10 points')),null)
  assert.equal(readScore(hardware.replace('hardware-review-score__stars','user-rating')),null)
  assert.equal(readScore(jetpack),9)
  assert.equal(readScore(jetpack.replace('bestRating','other')),null)
  assert.equal(readScore(jetpack.replace('reviewRating','aggregateRating')),null)
  assert.equal(readScore(jetpack+jetpack),null)
})
test('general publisher feeds keep handheld stories without filtering unrelated custom feeds',()=>{
  const feed=defaults.find(s=>s.id==='stuff').feed
  const item=title=>`<item><title>${title}</title><link>https://www.stuff.tv/test/</link><pubDate>2026-12-20</pubDate></item>`
  const other=item('Camera review')
  const mixed=other+item('Retroid Pocket 6 review')
  assert.deepEqual(parseFeed(mixed,feed).map(x=>x.title),['Retroid Pocket 6 review'])
  assert.deepEqual(parseFeed(other,feed),[])
  assert.equal(parseFeed(mixed,'https://example.org/feed/').length,2)
})
test('reads dated RSS and Atom items and discovers feeds',()=>{
  const url='https://sample.example/'
  const xml='<rss><channel><item><title><![CDATA[News &amp; views]]></title><link>/a</link><pubDate>2026-12-23</pubDate></item></channel></rss>'
  assert.equal(discover(xml,url),url)
  const row=parseFeed(xml,url)[0]
  assert.equal(row.title,'News & views')
  assert.equal(row.url,url+'a')
  assert.equal(discover('<link rel="alternate" type="application/rss+xml" href="/feed">',url),url+'feed')
  const atom='<entry><title>Device review</title><link rel="alternate" href="https://example.org/news"/><published>2026-10-11T05:29:00Z</published></entry>'
  assert.equal(parseFeed(atom,url)[0].url,'https://example.org/news')
  assert.throws(()=>parseFeed('<!doctype html><title>No feed</title>',url))
  assert.equal(discover('{"externalId":"UCgRaK4A7yi4ZELCLUjdP_pg"}','https://www.youtube.com/@TechDweeb'),defaults.find(d=>d.id==='td').feed)
})
test('assigns new reviews to the more specific device name',()=>{
  assert.equal(reviewMatch('Retroid Pocket Duo Lite review',devices)?.name,'Pocket Duo Lite')
  assert.equal(reviewMatch('Anbernic RG35XX SP in-depth review',devices)?.name,'RG35XX SP')
  assert.equal(reviewMatch('AYN Thor firmware update',devices),undefined)
  assert.equal(category('New Android firmware update'),'Features')
  assert.equal(category('Pocket Flip 3 preorders open'),'Announcements')
})
test('uses available variants for starting prices and skips stores with missing inventory',()=>{
  const sample=[{id:'one',url:'https://shop.example/products/one'}]
  const price=variants=>offers({products:[{handle:'one',title:'One',variants}]},sample).one
  assert.equal(price([{price:'30.00',available:false},{price:'60',available:true}]).price,60)
  assert.equal(price([{price:30,available:false}]).stock,'Sold out')
  assert.equal(price([{price:30}]),undefined)
  assert.throws(()=>offers({},sample))
})

test('guide ratings never enter the published average',()=>{
  assert.deepEqual(aggregate([{kind:'Setup guide',score:4},{kind:'Review',score:9}]),{score:9,count:1})
})

test('automatic Pocket S2 listings keep distinct links through repeated refreshes',()=>{
  const models=['auto-ayaneopockets2','auto-ayaneopockets2pro'].map((id,i)=>({id,brand:'AYANEO',name:i?'Pocket S2 Pro':'Pocket S2',reviews:[]}))
  const once=combine([],models,[],[])
  assert.deepEqual(once.map(d=>d.reviews.map(r=>r.kind)),[['Guide'],['Review']])
  assert.deepEqual(combine([],once,[],[]),once)
  assert.deepEqual(models.map(d=>d.reviews),[[],[]])
})

test('Smart Pro setup guides stay with the correct revision',()=>{
  const setup=id=>read('devices').find(d=>d.id===id).reviews.filter(r=>r.url.endsWith('/trimui-smart-pro-setup-guide/'))
  assert.equal(setup('trimui-smart-pro').length,2)
  assert.equal(setup('trimui-smart-pro-s').length,0)
})

test('Junub stays links-only while the other new publishers supply Community feeds',()=>{
  const junub=defaults.find(s=>s.id==='junub')
  assert.equal(usesFeed(junub),false)
  assert.equal(usesFeed({...junub,feed:junub.url+'feed/'}),true)
  assert.equal(usesFeed({...junub,id:'custom',url:'https://example.org/'}),true)
  assert.equal(devices.find(d=>d.id==='ayn-odin-3').reviews.find(r=>r.source===junub.id).score,8.4)
  for(const id of 'held telepolis pnick pocg julsa ubr gtg pocketable apctv tactician tomshwit cbloq ptactics tomsguide wired'.split(' ')){
    const source=defaults.find(s=>s.id===id)
    assert(safeUrl(source.feed)&&usesFeed(source),id)
  }
})

test('new feeds avoid duplicate catalog links, excluded ratings and unrelated news',()=>{
  const feed=id=>defaults.find(s=>s.id===id).feed
  const entry=(title,url)=>'<item><title>'+title+'</title><link>'+url+'</link><pubDate>2026-12-20</pubDate></item>'
  const gtg='https://geektogeekmedia.com/geekery/reviews/trimui-smart-retro-handheld-review/'
  assert.equal(parseFeed(entry('TrimUI Smart Review',gtg+'?utm_source=rss&amp;utm_campaign=review'),feed('gtg'))[0].url,gtg)
  assert.deepEqual(parseFeed(entry('Anbernic RG477V Review','https://heldgames.com/reviews/anbernic-rg477v/?ref=rss'),feed('held')),[])
  assert.deepEqual(parseFeed(entry('Phone review','https://www.telepolis.pl/test'),feed('telepolis')),[])
  assert.equal(parseFeed(entry('Nowa konsola przenośna','https://www.telepolis.pl/test'),feed('telepolis')).length,1)
})

test('scores with original scales use the published overall rating normalized to ten',()=>{
  const scaled=devices.flatMap(d=>d.reviews).filter(r=>r.originalScore!=null)
  assert(scaled.some(r=>r.scale===69))
  for(const r of scaled){
    assert(r.scale>0 && r.originalScore>=0 && r.originalScore<=r.scale)
    assert.equal(r.score,Math.round(1000*r.originalScore/r.scale)/100)
  }
})
