
import test from 'node:test'
import assert from 'node:assert/strict'
import {announced,discoverDevices,combine,isNewListing} from '../lib.js'

test('store variants and accessories do not create extra handhelds',()=>{
  const base=[{brand:'Retroid',name:'Pocket 4 / 4 Pro',url:'https://www.goretroid.com/products/retroid-pocket-4-handheld'}]
  assert.equal(isNewListing({...base[0],name:'Pocket 4'},base),false)
  assert.deepEqual(discoverDevices([{title:'Retroid Pocket 4 Pro announced',url:'https://example.org/'}],base),[])
  assert.equal(announced('Thumbstick caps for KONKR Pocket FIT',true),undefined)
  assert.equal(isNewListing({url:'https://shop.ayaneo.com/products/thumbstick-caps-for-ayaneo-pocket-micro-dmg'},[]),false)
  assert.equal(announced('Powkiddy X55 5.5 inch console',true).name,'X55')
  assert.equal(announced('KONKR Pocket FIT 8 Elite',true).name,'Pocket Fit 8 Elite')
})

test('name extraction works for announcement headlines and product titles',()=>{
  assert.equal(announced('Retroid announces the Pocket Flip 4 handheld').name,'Pocket Flip 4')
  assert.equal(announced('Anbernic RG60XX SP pre-orders open').name,'RG60XX SP')
  assert.equal(announced('AYN Thor 2 announced with dual screens').name,'Thor 2')
  assert.equal(announced('Retroid Pocket Duo Lite Handheld',true).name,'Pocket Duo Lite')
  for(const title of ['Rumor: Retroid announces Pocket 9','AYN Thor 2 case launches','Retroid Pocket 6 Review','Miyoo Mini V5 firmware announced','Retroid Pocket 7 screen protector preorders open'])assert.equal(announced(title),undefined)
})
test('known models and repeated announcements collapse and edits survive refresh',()=>{
  const base=[{id:'rp',brand:'Retroid',name:'Pocket 6'}]
  const news=['Retroid Pocket 6 announced','AYN Thor 2 revealed','AYN unveils Thor 2'].map(title=>({title,url:'https://example.org/'}))
  const auto=discoverDevices(news,base)
  assert.equal(auto.length,1)
  const update={...auto[0],name:'Thor 2',price:99}
  assert.deepEqual(combine(base,auto,[update],[]),[...base,update])
  assert.deepEqual(combine(base,auto,[update],[update.id]),base)
  assert.deepEqual(combine(base,auto,[{...update,id:'custom-42'}],[]).map(x=>x.id),['rp','custom-42'])
})

