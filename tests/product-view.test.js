import test from 'node:test'
import assert from 'node:assert/strict'
import {storeSnapshot} from '../scripts/shopping.js'
import {priceDrop,annotatePrices} from '../price-history.js'
import {variantListings,variantPhoto,syncPreview,selectedOffer} from '../assets/product-view.js'

test('detail price and availability follow exact configurations even with a shared image or no photo',()=>{
  const url='https://shop.example/products/test'
  const store={name:'Store',url,firstParty:true,images:['https://shop.example/black.jpg'],options:[
    {id:'1',name:'Black',image:0,price:249,stock:'In stock'},
    {id:'2',name:'Black',image:0,price:299,stock:'Sold out'},
    {id:'3',name:'Red',price:279,stock:'Pre-order'}]}
  const device={shopping:[store],price:249,stock:'In stock'}
  const state={url,selected:url+'?variant=2|Black'}
  assert.deepEqual(selectedOffer(device,state),{price:299,stock:'Sold out',description:'Black · Store',
    name:'Store',store:url,variant:url+'?variant=2',url:url+'?variant=2',drop:undefined})
  assert.equal(selectedOffer(device,{...state,onlyStock:true}),device)
  assert.equal(selectedOffer(device,{photo:store.images[0]}),device)
  assert.equal(selectedOffer(device,{url,selected:url+'?variant=3|Red'}).stock,'Pre-order')
  store.stale=true
  assert.equal(selectedOffer(device,state).stock,'Check store')
  assert.equal(selectedOffer(device,{...state,url:'other'}),device)
})

test('gallery highlights all matching configurations while a direct choice stays specific',()=>{
  const buttons=['black','white','black'].map((photoUrl,i)=>({
    dataset:{photoUrl,key:String(i)},setAttribute(attr,value){this[attr]=value},
    closest:()=>({getBoundingClientRect:()=>({top:0,bottom:300})}),
    getBoundingClientRect:()=>({top:20,bottom:65})
  }))
  function pressed(variantState){
    syncPreview({variantState,querySelectorAll:()=>buttons})
    return buttons.filter(b=>b['aria-pressed']==='true').map(b=>b.dataset.key)
  }
  assert.deepEqual(pressed({photo:'black'}),['0','2'])
  assert.deepEqual(pressed({selected:'2'}),['2'])
  assert.deepEqual(pressed({photo:'specs'}),[])
  assert.deepEqual(pressed({}),[])
})

const root='https://www.goretroid.com/',image='https://cdn.shopify.com/s/files/black.jpg'
const d={id:'rp6',name:'Pocket 6',brand:'Retroid',url:root+'products/rp6'}
const time=Date.parse('2026-12-29T12:00:00Z'),checked=new Date(time).toISOString()
const p={title:'Retroid Pocket 6',handle:'rp6',images:[{src:image,variant_ids:[2]},{src:image},
  {src:root+'cdn/shop/files/white.jpg'},{src:'http://untrusted.example/test.png'}],variants:[
  {id:1,title:'White / 8 GB',available:false,price:'200'},
  {id:2,title:'Black / 12 GB',available:true,price:'250'},
  {id:3,title:'Blue / 12 GB',available:true,price:'260',inventory_policy:'continue',inventory_quantity:0},
  {id:4,title:'Case only',available:true,price:'10'}
]}
test('manufacturer gallery preserves order and variants retain stock, price, and linked photo',()=>{
  const feed=storeSnapshot(root,{products:[p]},[d],null,checked)
  const row=feed.items.rp6
  assert.deepEqual(row.images,[image,root+'cdn/shop/files/white.jpg'])
  assert.equal(row.price,250)
  assert.deepEqual(row.options.map(o=>[o.id,o.name,o.price,o.stock,o.image]),[
    ['1','White / 8 GB',200,'Sold out',undefined],
    ['2','Black / 12 GB',250,'In stock',0],
    ['3','Blue / 12 GB',260,'Backorder',undefined]
  ])
  const reseller=storeSnapshot('https://shop.example.org/',{products:[p]},[d],null,checked).items.rp6
  assert.equal(reseller.images,undefined)
  assert.equal(reseller.options.length,3)
  assert.equal(variantPhoto(row,row.options[1]),image)
  assert.equal(variantPhoto(reseller,reseller.options[1]),image)
  assert.equal(variantPhoto(reseller,reseller.options[0]),'')
  assert.equal(variantListings({shopping:[row,reseller]}).length,2)
})
test('color previews use only explicit image associations, including photo zero',()=>{
  const offer={images:[image,root+'white.jpg']}
  assert.equal(variantPhoto(offer,{image:0}),image)
  assert.equal(variantPhoto(offer,{image:1}),root+'white.jpg')
  assert.equal(variantPhoto(offer,{image:2}),'')
  assert.equal(variantPhoto(offer,{preview:'javascript:alert(1)'}),'')
  assert.equal(variantPhoto({...offer,accessory:true},{image:0}),'')
})
test('only real options are listed and an accessory keeps its parent store freshness',()=>{
  const feed=storeSnapshot(root,{products:[{...p,variants:[{...p.variants[0],title:'Default Title'}]},
    {title:'RP6 Grip',handle:'grip',variants:[{id:5,title:'Black',price:'10',available:true}]}]},[d],null,checked)
  const list=variantListings({...d,shopping:[{...feed.items.rp6,stale:true,firstParty:true}]})
  assert.equal(list.length,1)
  assert.equal(list[0].stale,true)
  assert.equal(list[0].options[0].name,'Black')
})
test('manufacturer pages for a reseller-listed model preserve images and variant destinations across editions',()=>{
  const root='https://shop.ayaneo.com/'
  const device={id:'s',name:'Pocket S',brand:'AYANEO',url:'https://store.example/products/pocket-s'}
  const products=[1440,1080].map(n=>({handle:'pocket-s-'+n,title:'AYANEO Pocket S '+n+'P Edition',
    images:[{src:root+n+'.jpg',variant_ids:[n]}],variants:[{title:'Black '+n,id:n,price:n,available:true}]}))
  const row=storeSnapshot(root,{products},[device],null,checked).items.s
  assert.equal(row.price,1080)
  assert.deepEqual(row.options.map(v=>[v.url,row.images[v.image]]),[
    [root+'products/pocket-s-1080',root+'1080.jpg'],[root+'products/pocket-s-1440',root+'1440.jpg']
  ])
})
test('drops use only earlier in-stock checks for this store and product in the prior 30 days',()=>{
  const row={model:'retroidpocket6',url:d.url,stock:'In stock',checked,price:180}
  const history=[1,2,3].map(n=>[time-n*86400000,20000,'In stock'])
  const points=[...history,[time-31*86400000,1000,'In stock'],[time,50000,'In stock'],[time-1,1000,'Sold out']]
  assert.deepEqual(priceDrop(points,row),{median:20000,percent:10})
  assert.equal(priceDrop(history.slice(1),row),undefined)
  assert.equal(priceDrop(points,{...row,price:200}),undefined)
  assert.equal(priceDrop(points,{...row,stock:'Sold out'}),undefined)
  const grip={...row,url:root+'products/grip',price:6}
  row.accessories=[grip]
  const prior={model:row.model,stores:{[root]:history},accessories:{[grip.url]:history.map(([t,,s])=>[t,800,s])}}
  const feed={items:{rp6:row}}
  annotatePrices(prior,d,{[root]:feed})
  assert.equal(row.drop.percent,10)
  assert.equal(grip.drop.percent,25)
  feed.failed=true
  annotatePrices(prior,d,{[root]:feed})
  assert.equal(row.drop,undefined)
  assert.equal(grip.drop,undefined)
})
