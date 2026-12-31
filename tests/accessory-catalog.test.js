import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {accessoryCatalog,accessoryGroups,accessoryMatches,accessoryReviewMatch,accessoryText} from '../assets/accessory-catalog.js'
import {catalogFilter,resultCounts,searchCriteria} from '../assets/find.js'
import {readBookmarks,savedTiles,variantListings,variantPhoto} from '../assets/product-view.js'
import {storeSnapshot} from '../scripts/shopping.js'
import {recordPrices} from '../price-history.js'
import {defaultStores} from '../shopping.js'
import {ebayItems} from '../supabase/functions/market/providers.js'

const data=JSON.parse(await readFile(new URL('../data/accessories.json',import.meta.url)))
const {products,checked}=data,now=Date.parse(checked)
const build=options=>accessoryCatalog(data,{stores:defaultStores,now,...options})
const catalog=build()
const controller=products.find(d=>d.name==='Pro 3')
const clip=products.find(d=>d.id===controller.related[0])
const root=new URL(controller.url).origin+'/'

test('each accessory has an original source photo, store and relevant coverage',async()=>{
  const ids=new Set(catalog.map(d=>d.id))
  assert.equal(ids.size,products.length)
  assert.equal(new Set(catalog.map(d=>d.url)).size,products.length)
  for(const d of catalog){
    assert.match(d.id,/^accessory-[a-z0-9-]+$/)
    assert.ok(d.accessory&&!d.home&&d.connections.length&&d.platforms.length)
    assert.equal(d.shopping[0].url,d.url)
    assert.equal(new URL(d.image).origin,new URL(d.url).origin)
    assert.ok(d.image.startsWith('https://'))
    assert.ok(d.reviews.length&&d.reviews.every(r=>r.publisher&&r.url.startsWith('https://')))
    assert.equal(new Set(d.reviews.map(r=>r.url)).size,d.reviews.length)
    const photo=await readFile(new URL('../assets/devices/'+d.thumbnail,import.meta.url))
    assert.ok(photo.length>1000)
    assert.equal(photo[0],d.thumbnail.endsWith('.png')?0x89:0xff)
    for(const id of d.related||[])assert.ok(ids.has(id)&&d.id!==id)
  }
})

test('accessory search, saved items and counts respect scope, type, price and compatibility',()=>{
  const groups=accessoryGroups(catalog,{Availability:[],'Review score':[]})
  assert.ok(groups['Compatible with'].includes('Android'))
  assert.ok(groups.Connection.includes('USB-C'))
  const state=searchCriteria(new Map(Object.entries({scope:'accessories',terms:'phone',Budget:'50',
    'Accessory type':'Phone clamp controller','Compatible with':'Android',Connection:'USB-C'})))
  const rows=catalog.filter(catalogFilter(state,accessoryText,accessoryMatches))
  assert.ok(rows.length)
  assert.ok(rows.every(d=>d.platforms.includes('Android')&&d.price<=50&&d.connections.includes('USB-C')))
  const totals={handhelds:[],consoles:[],catalog:[],home:[],accessories:rows,allAccessories:catalog}
  for(const scope of ['all','accessories'])assert.deepEqual(resultCounts(scope,totals),[rows.length,catalog.length])
  const [saved]=savedTiles(catalog,readBookmarks([{id:clip.id}]))
  assert.equal(saved.id,clip.id)
  assert.ok(accessoryMatches(saved,'Accessory type','Phone mount'))
  assert.ok(!accessoryMatches(saved,'Screen layout','Single screen'))
})

test('curated, automatic and manual reviews deduplicate and honor source and score controls',()=>{
  const source={id:'tr',name:'TechRadar',active:true}
  const link=controller.reviews.find(r=>r.publisher===source.name)
  const story={title:'8BitDo Pro 3 review',source:'tr',url:link.url}
  const manual={source:'tr',device:controller.id,url:'https://example.org/guide',kind:'Guide',score:10,manual:true}
  const get=()=>build({sources:[source],personal:[manual],stories:[story,story],ratings:{[link.url]:{score:9}}}).find(d=>d.id===controller.id)
  assert.equal(get().reviews.filter(r=>r.url===link.url).length,1)
  assert.equal(get().reviews.find(r=>r.url===link.url).score,9)
  assert.equal(get().reviews.find(r=>r.url===manual.url).score,null)
  source.active=false
  assert.ok(!get().reviews.some(r=>r.publisher===source.name))
  assert.equal(accessoryReviewMatch('GameSir G8+ review',products)?.name,'G8 Plus')
  assert.equal(accessoryReviewMatch('8BitDo Pro 3 case review',products),undefined)
  assert.equal(accessoryReviewMatch('8BitDo Pro 30 review',products),undefined)
})

test('manufacturer imports use exact handles, preserve photos and variants and isolate add-on prices',()=>{
  const listing=(d,price)=>({title:d.brand+' '+d.name,handle:d.url.split('/').at(-1),
    images:[{src:d.image,variant_ids:[123]}],variants:[{title:'Orange',price,available:true,id:123}]})
  const other={...listing(controller,2),handle:'unrelated-controller'}
  const feed=storeSnapshot(root,{products:[other,listing(controller,60),listing(clip,12)]},[],null,checked,products)
  const feeds={[root]:feed}
  const find=options=>build({feeds,...options}).find(d=>d.id===controller.id)
  const model=find()
  assert.equal(model.price,60)
  assert.equal(model.stock,'In stock')
  const [offer]=variantListings(model)
  assert.equal(variantPhoto(offer,offer.options[0]),controller.image)
  assert.equal(offer.accessories[0].url,clip.url)
  assert.equal(offer.accessories[0].price,12)
  const history=recordPrices(null,model,feeds)
  assert.equal(history.stores[root][0][1],6000)
  assert.equal(history.accessories[clip.url][0][1],1200)
  assert.equal(history.variants[controller.url+'?variant=123'][0][1],6000)
  assert.equal(find({now:now+86400001}).price,null)
  assert.deepEqual(find({disabled:new Set([root])}).shopping,[])
  assert.equal(find({feeds:{},now:now+8*86400000}).price,null)
  assert.equal(find({feeds:{}}).shopping[0].snapshot,true)
  assert.deepEqual(find({feeds:{},disabled:new Set([root])}).shopping,[])
})

test('eBay identifies standalone accessories without mixing in parts for them',()=>{
  const itemSummaries=['8BitDo Pro 3 gamepad','8BitDo Pro 3 carrying case','8BitDo Pro 3 phone mount'].map((title,i)=>({
    title,itemId:String(i),price:{currency:'USD',value:'55'},itemWebUrl:'https://www.ebay.com/itm/'+i
  }))
  assert.deepEqual(ebayItems({itemSummaries},controller,products).map(o=>o.title),['8BitDo Pro 3 gamepad'])
})
