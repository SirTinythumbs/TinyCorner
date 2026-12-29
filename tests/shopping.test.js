import test from 'node:test'
import assert from 'node:assert/strict'
import {retailerList} from '../lib.js'
import {shoppingRows,defaultStores} from '../shopping.js'
import {loadStore,storeMatches,storeSnapshot} from '../scripts/shopping.js'
import {cacheCatalog} from '../supabase/functions/tinycorner/cache.js'

const url='https://shop.example.org/'
const stores=[{name:'Example',url},defaultStores[0]]
const checked=new Date().toISOString()
const device={brand:'Retroid',name:'Pocket 6',id:'rp6',url:stores[1].url+'products/rp6',price:244,stock:'In stock',checked}
const product={title:'Retroid Pocket 6 5.5-Inch AMOLED Handheld',handle:'retroid-pocket-6',
  variants:[{price:'9',title:'Only 128GB Card',available:true},{price:'19',title:'Game Card (No console)',available:true},
    {price:'240',available:false},{price:'259.99',available:true}]}
const snapshot=storeSnapshot(url,{products:[product]},[device],null,checked)
test('compare available variants, retain direct product URLs and honor per-browser exclusions',()=>{
  const rows=disabled=>shoppingRows(device,stores,new Set(disabled),{[url]:snapshot})
  assert.deepEqual(rows([]).map(o=>o.price),[244,259.99])
  assert.equal(rows([stores[1].url])[0].url,url+'products/retroid-pocket-6')
  assert.equal(rows([url,stores[1].url]).length,0)
  assert.equal(shoppingRows(device,[],new Set(),{[url]:snapshot}).length,0)
  assert.equal(shoppingRows({...device,name:'Pocket 7'},[stores[0]],new Set(),{[url]:snapshot}).length,0)
})
test('ignore accessories, different versions, malformed prices and ambiguous matches',()=>{
  const titles=['3D Printed Handle for Retroid Pocket 6','Retroid Pocket 6 TF Card','Retroid Pocket 6 Pro',
    'Retroid Pocket 60','Retroid Pocket 6 Carrying Case','Retroid Pocket 6 Screen Protector']
  const products=titles.map(title=>({...product,title}))
  products.push({...product,variants:[{price:'NaN',available:true}]})
  assert.deepEqual(storeMatches(url,{products},[device]),{})
  const pro={...device,name:'Pocket 6 Pro',id:'pro'}
  assert.deepEqual(Object.keys(storeMatches(url,{products},[device,pro])),['pro'])
})
test('prefer stock over sold out and mark failed feeds stale until a successful refresh',()=>{
  const sold={...product,handle:'sold',variants:[{price:120,available:false}]}
  assert.equal(storeMatches(url,{products:[sold,product]},[device]).rp6.stock,'In stock')
  const failed=storeSnapshot(url,null,[device],snapshot,checked)
  assert.equal(shoppingRows(device,stores,new Set(),{[url]:failed})[1].stale,true)
  assert.deepEqual(storeSnapshot(url,{products:[]},[device],failed,checked).items,{})
})
test('new storefronts require a public USD feed, with bounded pagination',async()=>{
  const read=async path=>({url:path,body:JSON.stringify(path.endsWith('cart.js')?{currency:'USD'}:
    path.endsWith('page=2')?{products:[product]}:{products:Array.from({length:250},(_,i)=>({handle:'p'+i}))})})
  const feed=await loadStore(url,null,read)
  assert.equal(feed.products.length,251)
  assert.equal(feed.partial,false)
  await assert.rejects(loadStore(url,null,async()=>({url,body:'{"currency":"GBP"}'})),/USD/)
  await assert.rejects(loadStore(url,null,async()=>({url:'https://other.example.org/'})),/redirect/)
})
test('validate storefronts and publish additions or an empty list without private fields',async()=>{
  for(const invalid of ['http://shop.example.org','https://127.0.0.1','https://example.org/product','https://user@example.org']){
    assert.throws(()=>retailerList([{name:'Bad',url:invalid}]))
  }
  assert.throws(()=>retailerList([...stores,{url:'https://www.shop.example.org/',name:'Duplicate'}]))
  for(const retailers of [stores,[]]){
    const state={edits:[],removed:[],reviews:[],sources:[],retailers}
    await cacheCatalog({...state,ticket:'private'},'revision',async(method,path,data)=>{
      if(method==='GET')return []
      assert.deepEqual(data.catalog,state)
    })
  }
})
