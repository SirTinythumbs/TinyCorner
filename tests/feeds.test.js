import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../lib.js'
import {planFeeds,preview} from '../supabase/functions/tinycorner/feeds.js'
import {cacheCatalog} from '../supabase/functions/tinycorner/cache.js'
import {preferredFeed,readLive} from '../live.js'

const site={name:'Example',id:'demo',active:true,url:'https://reader.example.com/',feed:''}
const item='<item><title>Handheld news</title><link>https://reader.example.com/post</link><pubDate>Fri, 20 Nov 2026 12:00:00 GMT</pubDate></item>'

test('publish the catalog before fetching, and never restore a deleted source from a late import',async()=>{
  let row
  const db=async(method,path,data)=>{
    if(method==='GET')return row?[structuredClone(row)]:[]
    if(method==='POST')row=structuredClone(data)
    if(method==='PATCH'&&path.endsWith(row.revision))Object.assign(row,structuredClone(data))
  }
  const base={edits:[],removed:[],reviews:[],sources:[]}
  await cacheCatalog({...base,sources:[site],ticket:'private'},'v1',db,async()=>{
    assert.deepEqual(row.catalog.sources,[site])
    assert.ok(!JSON.stringify(row).includes('private'))
    await cacheCatalog(base,'v2',db)
    return {address:site.url,items:[item]}
  })
  assert.equal(row.sha,'v2')
  assert.deepEqual(row.feeds,{})
  assert.deepEqual(row.catalog.sources,[])
})
test('visible tabs ask for changes only, without credentials',async t=>{
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url.searchParams.get('revision'),'neq.previous')
    assert.equal(options.credentials,'omit')
    assert.equal(options.cache,'no-store')
    assert.ok(options.headers.apikey.startsWith('sb_publishable_'))
    return Response.json([])
  })
  assert.equal(await readLive('previous'),undefined)
})
test('newest feed wins and a changed address cannot inherit old articles',()=>{
  const snapshot={news:{demo:[{title:'Scheduled'}]},checks:{demo:'2026-12-01'},addresses:{demo:site.url}}
  const live={demo:{address:site.url,checked:'2026-12-02',items:[{title:'Live'}]}}
  assert.equal(preferredFeed(site,snapshot,null,live).items[0].title,'Live')
  snapshot.checks.demo='2026-12-03'
  assert.equal(preferredFeed(site,snapshot,null,live).items[0].title,'Scheduled')
  assert.equal(preferredFeed({...site,url:site.url+'other'},snapshot,null,live),undefined)
})

test('publishing a website discovers its feed and imports stories',async()=>{
  const read=async url=>({url,body:url===site.url?'<link rel="alternate" type="application/rss+xml" href="/rss">':'<rss>'+item+'</rss>'})
  const result=await preview(site,read)
  assert.equal(result.address,site.url)
  assert.equal(result.items[0].title,'Handheld news')
  assert.equal(result.items[0].url,site.url+'post')
})
test('reject invalid or private addresses before sending any credentials',async()=>{
  for(const url of ['http://reader.example.com/','https://127.0.0.1/','https://app.internal/','https://user:pass@example.com/'])
    await assert.rejects(preview({...site,url}))
})
test('removed, disabled and changed publishers never reuse old stories',()=>{
  const existing={demo:{address:site.url,checked:new Date().toISOString(),items:[]}}
  assert.deepEqual(planFeeds({sources:[...defaults,site]},existing),{feeds:existing,missing:[]})
  for(const sources of [[],[{...site,active:false}],defaults])
    assert.deepEqual(planFeeds({sources},existing),{feeds:{},missing:[]})
  const edited={...site,feed:site.url+'rss2'}
  assert.deepEqual(planFeeds({sources:[edited]},existing),{feeds:{},missing:[edited]})
})
