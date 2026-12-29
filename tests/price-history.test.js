import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {historyFile,priceSeries,recordPrices} from '../price-history.js'
import {saveHistory} from '../scripts/price-history.js'
import {deviceKey} from '../lib.js'

const d={id:'rp6',brand:'Retroid',name:'Pocket 6'}
const retailers=['one','two'].map(name=>({name,url:'https://'+name+'.example/'}))
const [a,b]=retailers.map(s=>s.url)
const feed=(url,time,price=149.99,stock='In stock')=>({items:{
  [d.id]:{url:url+'products/rp6',checked:new Date(time).toISOString(),price,stock,model:deviceKey(d)}
}})
test('inventory updates preserve previous checks per store across separate runs',async t=>{
  const root=await mkdtemp(join(tmpdir(),'tinythumbs-prices-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const seed={[d.id]:recordPrices(null,d,{[a]:feed(a,1)})}
  const run=feeds=>saveHistory([d],feeds,seed,root)
  await run({[a]:feed(a,2),[b]:feed(b,2,200)})
  await run({[a]:feed(a,3,125,'Sold out'),[b]:{...feed(b,3,50),failed:true}})
  await run({[a]:feed(a,3),[b]:feed(b,1)})
  const path=join(root,historyFile(d))
  const saved=JSON.parse(await readFile(path))
  assert.deepEqual(saved.stores[a],[[1,14999,'In stock'],[2,14999,'In stock'],[3,12500,'Sold out']])
  assert.deepEqual(saved.stores[b],[[2,20000,'In stock']])
  await writeFile(path,'invalid')
  await assert.rejects(run({}),SyntaxError)
})
test('time filters, retailer switches, stock and model identity apply to history',()=>{
  const first=recordPrices(null,d,{[a]:feed(a,1,100),[b]:feed(b,1,50)})
  const second=recordPrices(first,d,{[a]:feed(a,2,180),[b]:feed(b,2,10,'Pre-order')})
  const third=recordPrices(second,d,{[a]:feed(a,3,140,'Sold out')})
  const series=priceSeries(d,[first,third],retailers,new Set([b]),2)
  assert.equal(series.length,1)
  assert.equal(series[0].low,18000)
  assert.equal(series[0].high,18000)
  assert.equal(series[0].last[1],14000)
  assert.equal(priceSeries(d,[third],retailers,new Set(),2)[1].low,null)
  assert.equal(priceSeries(d,[first,third],retailers,new Set())[0].points.length,3)
  assert.deepEqual(priceSeries({...d,name:'Pocket 7'},[third],retailers,new Set()),[])
})
test('invalid values, cross-store links and old models cannot create observations',()=>{
  for(const f of [feed(a,1,NaN),feed(a,1,0),feed(b,1),feed(a,1,-5),{}]){
    assert.deepEqual(recordPrices(null,d,{[a]:f}).stores,{})
  }
  assert.deepEqual(recordPrices(null,{...d,name:'New model'},{[a]:feed(a,1)}).stores,{})
  assert.throws(()=>historyFile({id:'../bad'}))
})
test('backfilled observations belong to the catalog retailer and are chronological',async()=>{
  const seed=JSON.parse(await readFile('data/price-seed.json'))
  const devices=JSON.parse(await readFile('data/devices.json'))
  for(const [id,record] of Object.entries(seed)){
    const device=devices.find(d=>d.id===id)
    assert.equal(record.model,deviceKey(device))
    const points=record.stores[new URL(device.url).origin+'/']
    assert.ok(points.length)
    assert.ok(points.every(([time,cents],i)=>cents>0&&(!i||time>points[i-1][0])))
  }
})
