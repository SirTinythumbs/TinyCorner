import test from 'node:test'
import assert from 'node:assert/strict'
import {inventoryWatcher,inventoryUrl,newerSnapshot,snapshotUrl} from '../inventory.js'

const stores=[{url:'https://store.example/'}]
const now=Date.parse('2026-12-29T12:00:00Z')
const live={catalog:{retailers:stores},published_at:new Date(now).toISOString()}
const before={news:{},updated:new Date(now-60000).toISOString(),shopping:{}}
const after={news:{},updated:new Date(now+10000).toISOString(),shopping:{[stores[0].url]:{items:{}}}}

test('an open tab finds a new inventory commit, skips duplicate downloads and stops polling',async t=>{
  const watch=inventoryWatcher(),loads=[]
  let sha='a'.repeat(40)
  const ref=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.credentials,'omit')
    assert.equal(options.cache,'no-store')
    return Response.json({object:{sha}})
  })
  const load=async pin=>{loads.push(pin);return pin.startsWith('b')}
  for(const ms of [0,1000,10000])assert.equal(await watch(stores,live,before,load,now+ms),false)
  sha='b'.repeat(40)
  assert.equal(await watch(stores,live,before,load,now+20000),true)
  assert.equal(await watch(stores,live,after,load,now+30000),false)
  assert.deepEqual(loads,['a'.repeat(40),sha])
  assert.equal(ref.mock.callCount(),3)
  assert.equal(inventoryUrl(sha),snapshotUrl.replace('/updates/','/'+sha+'/'))
  assert.equal(inventoryUrl('../bad'),snapshotUrl)
})

test('late branch responses cannot roll back a newer snapshot',()=>{
  assert.ok(newerSnapshot(after,before))
  assert.ok(newerSnapshot(before,{}))
  for(const next of [before,after,{},null])assert.equal(newerSnapshot(next,after),false)
})

test('rate limits fall back to the branch and pause retries, even for re-added stores',async t=>{
  const watch=inventoryWatcher(),load=t.mock.fn(async()=>false)
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:403}))
  const cached={...before,shopping:after.shopping}
  await watch(stores,null,cached,load,now)
  assert.equal(load.mock.callCount(),0)
  await watch(stores,live,cached,load,now)
  await watch(stores,live,cached,load,now+10000)
  assert.equal(load.mock.callCount(),1)
  assert.deepEqual(load.mock.calls[0].arguments,[])
})
