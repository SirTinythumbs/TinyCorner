import test from 'node:test'
import assert from 'node:assert/strict'
import {storeSnapshot} from '../scripts/shopping.js'
import {shoppingRows} from '../shopping.js'
import {recordPrices} from '../price-history.js'

const root='https://www.goretroid.com/'
const checked=new Date().toISOString()
const product=(handle,title,price='19.99')=>({handle,title,variants:[{price,available:true}]})
const consoles=[product('rp6','Retroid Pocket 6 Handheld','244'),product('duo','Retroid Pocket Duo','259'),
  product('lite','Retroid Pocket Duo Lite','149')]
const devices=consoles.map(p=>({id:p.handle,brand:'Retroid',name:p.title.slice(8).replace(' Handheld',''),url:root+'products/'+p.handle}))
const snapshot=(...extras)=>storeSnapshot(root,{products:[...consoles,...extras]},devices,null,checked)
test('thumbnails use the matching manufacturer variant and preserve the image version',()=>{
  const src='https://cdn.shopify.com/s/files/1/'
  const {items}=snapshot({handle:'glass',title:'Screen Protector',variants:[
    {id:1,title:'Duo Lite',price:'8',available:true},{id:2,title:'RP6',price:'15',available:true}
  ],images:[
    {src:src+'duo.jpg',variant_ids:[1]},{src:src+'rp6.jpg?v=7',variant_ids:[2]}
  ]})
  assert.equal(items.rp6.accessories[0].image,src+'rp6.jpg?v=7&width=160')
  assert.equal(items.lite.accessories[0].image,src+'duo.jpg?width=160')
})
test('only manufacturer or Shopify photos are used, and missing photos retain the listing',()=>{
  const grip=product('grip','RP6 Grip')
  const photo=images=>snapshot({...grip,images}).items.rp6.accessories[0].image
  assert.equal(photo([{src:'https://other.example/item.png'},{src:root+'cdn/shop/files/grip.jpg'}]),root+'cdn/shop/files/grip.jpg?width=160')
  assert.equal(photo([{src:'javascript:alert(1)'},{src:'https://cdn.shopify.com.other.example/a'}]),undefined)
  assert.equal(photo(undefined),undefined)
})
test('manufacturer accessories support abbreviated, shared and model-specific names',()=>{
  const grip=product('grip','Retroid Official Grip for RP6')
  const {items}=snapshot(grip,grip,product('bag','Retroid Pocket Duo and Duo Lite Carrying Case'),
    product('stylus','Retroid Official Grip with Stylus for Duo Lite'),product('generic','Retroid Official Charger'),
    product('other','Retroid Pocket 60 Screen Protector'),product('invalid','RP6 Case','0'))
  assert.deepEqual(items.rp6.accessories.map(a=>a.url),[root+'products/grip'])
  assert.deepEqual(items.duo.accessories.map(a=>a.url),[root+'products/bag'])
  assert.equal(items.lite.accessories.length,2)
  assert.equal(snapshot().items.rp6.accessories,undefined)
})
test('only links in the same manufacturer product description can attach unnamed accessories',()=>{
  const page={...consoles[0],body_html:'<a href="/collections/accessories/products/dock?variant=12">Dock</a><a href="https://other.example/products/case">Case</a>'}
  const products=[page,product('dock','Official Dock'),product('case','Carrying Case')]
  const read=url=>storeSnapshot(url,{products},devices,null,checked).items.rp6
  assert.deepEqual(read(root).accessories.map(a=>a.name),['Official Dock'])
  assert.equal(read('https://reseller.example/').accessories,undefined)
})
test('variant prices and stock stay separate from handheld price, history and store preferences',()=>{
  const feed=snapshot({handle:'glass',title:'Screen Protector',variants:[
    {title:'RP6',price:'15',available:false},{title:'Duo Lite',price:'8',available:true}
  ]})
  const stores=[{url:root,name:'Retroid'}],feeds={[root]:feed}
  const [row]=shoppingRows(devices[0],stores,new Set(),feeds)
  assert.equal(row.price,244)
  assert.equal(row.stock,'In stock')
  assert.equal(row.accessories[0].stock,'Sold out')
  assert.equal(row.accessories[0].price,15)
  assert.equal(feed.items.lite.accessories[0].price,8)
  assert.equal(feed.items.duo.accessories,undefined)
  assert.equal(recordPrices(null,devices[0],feeds).stores[root][0][1],24400)
  assert.deepEqual(shoppingRows(devices[0],stores,new Set([root]),feeds),[])
})
