import test from 'node:test'
import assert from 'node:assert/strict'
import {marketClient,ebayItems} from '../supabase/functions/market/providers.js'
import {handle} from '../supabase/functions/market/index.js'
import {listingGroups,hasListings,defaultStores,shoppingRows} from '../shopping.js'

const device={id:'rp6',brand:'Retroid',name:'Pocket 6'}
const catalog=[device,{...device,name:'Pocket 6 Pro'}]
const listing=(i,suffix='')=>({itemId:String(i),title:'Retroid Pocket 6 '+suffix,
  itemWebUrl:'https://www.ebay.com/itm/'+i,price:{currency:'USD',value:String(300-i)},condition:'Used'})

test('eBay keeps Best Match order for five unique consoles and excludes accessories, ended and unrelated offers',()=>{
  const itemSummaries=[listing(1,'case'),listing(2,'Pro'),listing(3,'0'),
    {...listing(4),itemEndDate:'2020-01-01'}, {...listing(5),price:{currency:'CAD',value:140}},
    {...listing(6),itemWebUrl:'https://example.com/itm/6'},listing(7,'128GB'),listing(7),
    listing(8),listing(9),listing(10),listing(11),listing(12)]
  const items=ebayItems({itemSummaries},device,catalog)
  assert.deepEqual(items.map(o=>o.price),[293,292,291,290,289])
  assert.equal(items[0].condition,'Used')
  assert.deepEqual(ebayItems({},device,catalog),[])
})
test('unconfigured eBay makes no network requests',async()=>{
  const client=marketClient(()=>null,()=>assert.fail())
  assert.deepEqual(await client.lookup('ebay',device,catalog),{status:'unconfigured'})
})
test('sandbox uses separate credentials, endpoints and clearly labeled listings',async()=>{
  const env={EBAY_SANDBOX_CLIENT_ID:'test-app',EBAY_SANDBOX_CLIENT_SECRET:'test-secret'}
  const get=name=>env[name]
  assert.equal(marketClient(get).configured('ebay'),false)
  const client=marketClient(get,async(url,opts)=>{
    assert.equal(new URL(url).origin,'https://api.sandbox.ebay.com')
    if(url.endsWith('/token')){
      assert.equal(opts.headers.Authorization,'Basic '+btoa('test-app:test-secret'))
      return Response.json({access_token:'test-token',expires_in:3600})
    }
    return Response.json({itemSummaries:[listing(1),{...listing(2),itemWebUrl:'https://www.sandbox.ebay.com/itm/2'}]})
  },{sandbox:true})
  const result=await client.lookup('ebay',device,catalog)
  assert.equal(result.sandbox,true)
  assert.equal(result.items.length,1)
  assert.equal(result.items[0].url,'https://www.sandbox.ebay.com/itm/2')
  assert.doesNotMatch(JSON.stringify(result),/test-secret|test-token/)
})
test('provider adapters request the correct model, reuse OAuth and only return public fields',async()=>{
  const calls=[]
  const client=marketClient(()=>'dummy',async(url,options)=>{
    calls.push(url)
    assert.equal(options.redirect,'error')
    if(url.endsWith('/token'))return Response.json({access_token:'mock-access',expires_in:7200})
    assert.equal(new URL(url).searchParams.get('q'),'Retroid Pocket 6')
    assert.equal(options.headers.Authorization,'Bearer mock-access')
    return Response.json({itemSummaries:[listing(1)]})
  })
  for(const source of ['ebay','ebay']){
    const data=await client.lookup(source,device,catalog)
    assert.equal(data.status,'ok')
    assert.equal(data.items[0].price,299)
    assert.doesNotMatch(JSON.stringify(data),/dummy|mock-access/)
  }
  assert.equal(calls.length,3)
})
test('edge endpoint rejects other origins and client-supplied unknown models before paid lookups',async t=>{
  const req=origin=>new Request('https://example.org/?source=ebay&id=rp6&model=wrong',{headers:{Origin:origin}})
  assert.equal((await handle(req('https://example.org'))).status,403)
  t.after(()=>{delete globalThis.Deno})
  globalThis.Deno={env:{get:()=> 'test'}}
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.endsWith('devices.json'))return Response.json([device])
    if(url.endsWith('overrides.json'))return Response.json({edits:[],removed:[]})
    if(url.endsWith('latest.json'))return Response.json({})
    throw Error('Unexpected call')
  })
  const r=await handle(req('https://tinythumbs.blog'))
  assert.deepEqual(await r.json(),{status:'unknown'})
})
test('only display groups with matching offers, including sold-out listings',()=>{
  assert.deepEqual(listingGroups([]),[])
  for(const store of [defaultStores[0],defaultStores.at(-1)]){
    const [offer]=shoppingRows({...device,url:store.url+'products/device'},[store],new Set())
    assert.equal(offer.firstParty,store===defaultStores[0])
    assert.deepEqual(listingGroups([{...offer,stock:'Sold out'}]).map(([name])=>name),
      [offer.firstParty?'First party':'Third-party retailers'])
  }
})
test('only reveal the eBay tab after listings arrive',()=>{
  for(const result of [undefined,{status:'error'},{status:'unconfigured'},{status:'ok',items:[]}]){
    assert.equal(hasListings(result),false)
  }
  assert.equal(hasListings({status:'ok',items:[{title:'Retroid Pocket 6'}]}),true)
})
