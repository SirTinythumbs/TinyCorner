import test from 'node:test'
import assert from 'node:assert/strict'
import {bookmarkVariant,savedDevice,selectedOffer} from '../assets/product-view.js'

function fixture(){
  const url='https://shop.example/products/handheld'
  const store={name:'Shop',url,firstParty:true,images:['https://shop.example/black.jpg'],options:[
    {id:'1',name:'Black / 8 GB',price:244,stock:'In stock',image:0},
    {id:'2',name:'Black / 12 GB',price:279,stock:'In stock',image:0}]}
  const d={brand:'Retroid',name:'Pocket 6',price:244,stock:'In stock',shopping:[store]}
  const selection=selectedOffer(d,{url,selected:url+'?variant=2|Black / 12 GB'})
  return {d,store,bookmark:JSON.parse(JSON.stringify(bookmarkVariant(d,selection)))}
}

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
