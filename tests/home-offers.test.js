import assert from 'node:assert/strict'
import test from 'node:test'
import {homeCatalog} from '../assets/home-consoles.js'
import {withConsoleOffers,observed,consoleStores} from '../assets/home-offers.js'
import {steamStore,ayaneoStore} from '../assets/home-stock.js'
import {homeMasks,homeAsset} from '../assets/home-masks.js'
import {frontViews} from '../assets/front-views.js'

const stores=[steamStore,{name:'AYANEO',url:ayaneoStore},...consoleStores]
const now=Date.parse(observed)
const catalog=homeCatalog([])
const priceFor=(d,disabled=[],time=now)=>withConsoleOffers(d,stores,new Set(disabled),time)

test('standalone consoles use the same masked, proportional thumbnails as handhelds',()=>{
  const views=frontViews(homeMasks,homeAsset)
  for(const d of catalog){
    const view=views[d.id]
    assert.ok(view.url.startsWith('assets/devices/'+d.id+'-photo.webp?'))
    assert.match(view.render(d.name),/clip-path="url\(#cut-/)
    assert.match(view.render(d.name),/preserveAspectRatio="xMidYMid meet"/)
  }
  assert.ok(!views['anbernic-win600'])
})

test('observations have store destinations and age out without inventing live stock',()=>{
  for(const d of catalog){
    const offer=priceFor(d)
    if(['home-polymega-pm01','home-retrousb-avs'].includes(d.id)){
      assert.equal(offer.price,null)
      assert.deepEqual(offer.shopping,[])
      assert.equal(new URL(d.resaleGuide).hostname,'www.pricecharting.com')
      continue
    }
    assert.ok(offer.price>0)
    assert.ok(offer.shopping.every(o=>new URL(o.url).protocol==='https:'&&o.configuration))
    assert.equal(priceFor(d,stores.map(s=>s.url)).shopping.length,0)
    const expired=priceFor(d,[],now+8*86400000)
    assert.equal(expired.price,null)
    assert.equal(expired.shopping[0].stale,true)
  }
})

test('seller controls, pre-owned prices and existing inventory are respected',()=>{
  const xbox=catalog.find(d=>d.name==='Xbox Series X')
  assert.equal(priceFor(xbox).shopping[0].name,'GameStop')
  assert.equal(priceFor(xbox,['https://www.gamestop.com/']).stock,'Sold out')
  assert.match(priceFor(catalog[0]).shopping[0].configuration,/Pre-owned/)
  const pc=catalog.find(d=>d.name==='AM01')
  const fresh={...pc,price:321,shopping:[{price:321,url:pc.url,stock:'In stock',stale:false}]}
  assert.deepEqual(priceFor(fresh),fresh)
  assert.equal(priceFor({...pc,manual:true}).shopping.length,0)
})
