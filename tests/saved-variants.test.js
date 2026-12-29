import test from 'node:test'
import assert from 'node:assert/strict'
import {bookmarkVariant,savedDevice,selectedOffer,bookmarkKey,readBookmarks,savedTiles,savedThumbnail} from '../assets/product-view.js'

function fixture(){
  const url='https://shop.example/products/handheld'
  const store={name:'Shop',url,firstParty:true,images:['https://shop.example/black.jpg'],options:[
    {id:'1',name:'Black / 8 GB',price:244,stock:'In stock',image:0},
    {id:'2',name:'Black / 12 GB',price:279,stock:'In stock',image:0}]}
  const d={brand:'Retroid',name:'Pocket 6',price:244,stock:'In stock',shopping:[store]}
  const selection=selectedOffer(d,{url,selected:url+'?variant=2|Black / 12 GB'})
  return {d,store,bookmark:JSON.parse(JSON.stringify(bookmarkVariant(d,selection)))}
}

test('legacy bookmarks migrate and same-photo options restore and remove independently',()=>{
  const {d,store,bookmark}=fixture()
  d.id='rp6'
  const saved=readBookmarks(null,[d.id,'other'],{rp6:bookmark})
  const first=bookmarkVariant(d,selectedOffer(d,{url:store.url,selected:store.url+'?variant=1|Black / 8 GB'}))
  saved.set(bookmarkKey(d.id,first),{...first,id:d.id})
  saved.set(bookmarkKey(d.id),{id:d.id})
  const restored=readBookmarks(JSON.parse(JSON.stringify([...saved.values()])))
  assert.equal(restored.size,4)
  const rows=savedTiles([d],restored)
  assert.deepEqual(rows.map(r=>r.price),[279,244,244])
  assert.equal(rows[0].restore.state.selected,store.url+'?variant=2|Black / 12 GB')
  assert.equal(rows[1].restore.state.selected,store.url+'?variant=1|Black / 8 GB')
  restored.delete(rows[1].bookmarkKey)
  assert.deepEqual(savedTiles([d],restored).map(r=>r.price),[279,244])
  assert.equal(readBookmarks([],['rp6'],{rp6:bookmark}).size,0)
})

test('saved thumbnails use the current photo for each exact variant and leave generic saves alone',()=>{
  const {d,store,bookmark}=fixture()
  d.id='rp6'
  store.images.push('https://cdn.shopify.com/s/files/silver.jpg?v=3')
  Object.assign(store.options[1],{image:1,name:'Silver / 12 GB'})
  const saved=readBookmarks([{id:d.id,...bookmark},{id:d.id,model:bookmark.model,variant:store.url+'?variant=1'},{id:d.id}])
  const thumbs=()=>savedTiles([d],saved).map(savedThumbnail)
  assert.deepEqual(thumbs(),['https://cdn.shopify.com/s/files/silver.jpg?v=3&width=640',store.images[0],''])
  store.options.reverse()
  assert.equal(thumbs()[1],store.images[0])
  delete store.options[0].image
  store.options[0].preview='https://shop.example/silver.jpg'
  assert.equal(thumbs()[0],store.options[0].preview)
  store.options[0].preview='javascript:alert(1)'
  assert.equal(thumbs()[0],'')
  store.options.pop()
  assert.equal(thumbs()[1],'')
})

test('a saved configuration resolves current stock, drop and price without changing the main catalog',()=>{
  const {d,store,bookmark}=fixture()
  assert.equal(bookmark.price,undefined)
  const drop={percent:10,median:27900}
  Object.assign(store.options[1],{price:251.1,drop})
  store.options.reverse()
  const item=savedDevice(d,bookmark)
  assert.equal(item.price,251.1)
  assert.equal(item.savedOffer.drop,drop)
  assert.equal(item.name,d.name)
  assert.equal(d.price,244)
  assert.equal(item.restore.image,store.images[0])
  assert.equal(selectedOffer(d,item.restore.state).variant,bookmark.variant)
  store.options[0].stock='Sold out'
  assert.equal(savedDevice(d,bookmark).stock,'Sold out')
  store.stale=true
  assert.equal(savedDevice(d,bookmark).stock,'Check store')
})

test('missing variants never inherit a different listing, and ordinary saves still work',()=>{
  const {d,store,bookmark}=fixture()
  assert.equal(savedDevice(d),d)
  assert.equal(bookmarkVariant(d,d),null)
  store.options.pop()
  const missing=savedDevice(d,bookmark)
  assert.equal(missing.price,null)
  assert.equal(missing.savedOffer.drop,undefined)
  assert.equal(missing.savedOffer.description,bookmark.label)
  store.url='https://other.example/products/handheld'
  store.options[0].id='2'
  assert.equal(savedDevice(d,bookmark).savedOffer.missing,true)
})
