import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {systems,homeCatalog} from '../assets/home-consoles.js'
import {ayaneoStore,steamStore} from '../assets/home-stock.js'
import {steamSnapshot,steamPackage,addHomeOffers} from '../scripts/home-inventory.js'
import {storeSnapshot} from '../scripts/shopping.js'
import {saveHistory} from '../scripts/price-history.js'
import {historyFile,priceSeries,recordPrices} from '../price-history.js'
import {inventoryFeeds} from '../inventory.js'
import {bookmarkVariant,readBookmarks,savedTiles,savedThumbnail,selectedOffer} from '../assets/product-view.js'

const now=Date.parse('2026-12-29T12:00:00Z')
const time=i=>new Date(now+10800000*i).toISOString()
const checked=time(0)
test('a failed local request cannot hide scheduled inventory or replace a newer price',()=>{
  const published={[ayaneoStore]:{checked}}
  for(const preview of [{failed:true},{checked:time(-1)}]){
    assert.deepEqual(inventoryFeeds(published,{[ayaneoStore]:preview}),published)
  }
  const recent={[ayaneoStore]:{checked:time(1)}}
  assert.deepEqual(inventoryFeeds(published,recent),recent)
})
const steam=systems.find(d=>d.brand==='Valve')
const pcs=systems.filter(d=>d.brand==='AYANEO')
const pc=pcs.find(d=>d.name==='AM01')
const product=(d,variants)=>({handle:d.url.split('/').at(-1),title:d.name,variants})
function miniFeed(products,previous,partial=false){
  const data={products,partial}
  return addHomeOffers(ayaneoStore,data,storeSnapshot(ayaneoStore,data,[],previous,checked),previous)
}
function reader({name='Steam Machine 512GB',currency='USD',final=104900,...availability}={}){
  return async url=>{
    const u=new URL(url)
    if(u.pathname==='/api/packagedetails'){
      assert.equal(u.searchParams.get('packageids'),String(steamPackage))
      assert.equal(u.searchParams.get('cc'),'us')
      return JSON.stringify({[steamPackage]:{success:true,data:{name,price:{currency,final}}}})
    }
    const input=JSON.parse(u.searchParams.get('input_json'))
    assert.deepEqual(input.packageid,[steamPackage])
    assert.equal(input.context.country_code,'US')
    return JSON.stringify({response:{details:[{packageid:steamPackage,allow_purchase_in_country:true,
      inventory_available:true,...availability}]}})
  }
}

test('AYANEO reads all four exact listings with handheld pricing and availability rules',()=>{
  const products=pcs.map((d,i)=>product(d,[{price:'200',available:false},{price:String(350+i),available:true}]))
  products.unshift({handle:'ayaneo-retro-mini-pc-am01s',variants:[{price:1,available:true}]})
  const feed=miniFeed(products)
  assert.equal(Object.keys(feed.items).length,4)
  for(const [i,d] of pcs.entries()){
    const item=feed.items[d.id]
    assert.equal(item.price,350+i)
    assert.equal(item.stock,'In stock')
    assert.equal(item.url,d.url)
    assert.equal(item.checked,checked)
  }
  const sold=miniFeed([product(pc,[{price:250,available:false}])])
  assert.equal(sold.items[pc.id].stock,'Sold out')
  assert.equal(Object.keys(sold.items).length,1)
})

test('mini PCs expose gallery, accessory, variant history and saved configurations',()=>{
  const photo='https://cdn.shopify.com/test/blue.png'
  const model=product(pc,[{id:42,title:'Blue / 32 GB',price:499,available:true},{id:43,title:'White / 16 GB',price:399,available:true}])
  model.images=[{src:photo,variant_ids:[42]}]
  model.body_html='<a href="/products/mini-stand">Stand</a>'
  const accessory={handle:'mini-stand',title:'AM01 stand',variants:[{title:'Black',price:19,available:true}]}
  const feeds={[ayaneoStore]:miniFeed([model,accessory])}
  const d=homeCatalog([],[],[],{feeds,now,models:[pc]})[0]
  assert.equal(d.price,399)
  assert.equal(d.shopping[0].accessories[0].price,19)
  const selected=selectedOffer(d,{photo})
  assert.equal(selected.price,499)
  const bookmark=bookmarkVariant(d,selected)
  const [tile]=savedTiles([d],readBookmarks([{...bookmark,id:d.id,home:true}]))
  assert.equal(tile.price,499)
  assert.equal(new URL(savedThumbnail(tile)).pathname,'/test/blue.png')
  const history=recordPrices(null,d,feeds)
  assert.equal(history.variants[bookmark.variant][0][1],49900)
  assert.equal(history.accessories[ayaneoStore+'products/mini-stand'][0][1],1900)
})

test('third-party console listings respect model boundaries, history and excluded stores',()=>{
  const url='https://store.example/'
  const data={products:[{title:'Sony PlayStation 5 Pro',handle:'ps5-pro',variants:[{price:649,available:true}]}]}
  const feed=addHomeOffers(url,data,{items:{},checked})
  assert.deepEqual(Object.keys(feed.items),['home-ps5-pro'])
  const feeds={[url]:feed}
  const find=disabled=>homeCatalog([],[],[],{feeds,stores:[{url,name:'Shop'}],disabled,now}).find(d=>d.id==='home-ps5-pro')
  const available=find(new Set())
  assert.equal(available.price,649)
  assert.equal(available.shopping[0].firstParty,false)
  assert.equal(recordPrices(null,available,feeds).stores[url][0][1],64900)
  assert.equal(find(new Set([url])).price,null)
})

test('missing, partial and malformed listings preserve the previous check without adding a sale',()=>{
  const previous=miniFeed([product(pc,[{price:300,available:true}])])
  for(const products of [[],[product(pc,[null])],[product(pc,[{price:100}])]]){
    const snapshot=miniFeed(products,previous,true)
    const feeds={[ayaneoStore]:snapshot}
    const d=homeCatalog([],[],[],{feeds,now}).find(d=>d.id===pc.id)
    assert.equal(d.price,null)
    assert.equal(d.stock,'Check store')
    assert.equal(d.shopping[0].price,300)
    assert.equal(d.shopping[0].stale,true)
    assert.deepEqual(recordPrices(null,pc,feeds).stores,{})
  }
})

test('Steam requires both a standalone USD package and explicit regional stock',async()=>{
  const valid=await steamSnapshot(reader(),null,checked)
  assert.equal(valid.items[steam.id].price,1049)
  assert.equal(valid.items[steam.id].stock,'In stock')
  const sold=await steamSnapshot(reader({inventory_available:false}),valid,time(1))
  assert.equal(sold.items[steam.id].stock,'Sold out')
  for(const invalid of [{currency:'CAD'},{name:'Steam Machine 512GB + Controller'},{packageid:42},
    {inventory_available:null},{allow_purchase_in_country:false},{requires_reservation:true},{final:0}]){
    const failed=await steamSnapshot(reader(invalid),valid,time(1))
    assert.equal(failed.failed,true)
    assert.equal(failed.checked,checked)
    assert.deepEqual(recordPrices(null,steam,{[steamStore.url]:failed}).stores,{})
  }
})

test('disabled, failed and old Steam results never count as current inventory',async()=>{
  const feed=await steamSnapshot(reader(),null,checked)
  const failed=await steamSnapshot(async()=>{throw Error('timeout')},feed,time(1))
  const find=(snapshot,settings)=>homeCatalog([],[],[],{feeds:{[steamStore.url]:snapshot},now,...settings})
    .find(d=>d.id===steam.id)
  assert.equal(find(feed).price,1049)
  assert.equal(find(failed).shopping[0].stale,true)
  assert.equal(find(failed).price,null)
  assert.equal(find(feed,{now:now+86400001}).stock,'Check store')
  assert.deepEqual(find(feed,{disabled:new Set([steamStore.url])}).shopping,[])
})

test('scheduled history archives price drops, stock changes and no duplicate or failed checks',async t=>{
  const root=await mkdtemp(join(tmpdir(),'tinythumbs-inventory-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  let snapshot
  for(let i=0;i<5;i++){
    snapshot=await steamSnapshot(reader({final:i<3?100000:90000,inventory_available:i!==4}),snapshot,time(i))
    await saveHistory([steam],{[steamStore.url]:snapshot},{},root)
    if(i===3)assert.equal(snapshot.items[steam.id].drop.percent,10)
  }
  await saveHistory([steam],{[steamStore.url]:snapshot},{},root)
  await saveHistory([steam],{[steamStore.url]:{...snapshot,failed:true}},{},root)
  const record=JSON.parse(await readFile(join(root,historyFile(steam)),'utf8'))
  const [series]=priceSeries(steam,[record],[steamStore],new Set())
  assert.equal(series.points.length,5)
  assert.deepEqual(series.last,[Date.parse(time(4)),90000,'Sold out'])
  assert.equal(series.low,90000)
  assert.equal(series.high,100000)
})
