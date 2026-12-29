import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {historyFile,priceSeries,recordPrices,variantKey,annotatePrices} from '../price-history.js'
import {saveHistory} from '../scripts/price-history.js'
import {deviceKey} from '../lib.js'

const d={id:'rp6',brand:'Retroid',name:'Pocket 6'}
const retailers=['one','two'].map(name=>({name,url:'https://'+name+'.example/'}))
const [a,b]=retailers.map(s=>s.url)
const feed=(url,time,price=149.99,stock='In stock')=>({items:{
  [d.id]:{url:url+'products/rp6',checked:new Date(time).toISOString(),price,stock,model:deviceKey(d)}
}})
test('option drops and history isolate store, product page and configuration',()=>{
  let previous
  for(let i=1;i<=4;i++){
    const feeds={[a]:feed(a,i,99),[b]:feed(b,i,75)}
    for(const [root,f] of Object.entries(feeds)){
      const store=f.items.rp6
      store.options=[
        {name:'Black',id:'1',price:root===b?75:i===4?150:200,stock:'In stock'},
        {name:'Black',id:'2',price:300,stock:'In stock'},
        {name:'Black',id:'3',url:root+'products/edition',price:275,stock:'Sold out'}]
    }
    annotatePrices(previous,d,feeds)
    const store=feeds[a].items.rp6
    if(i===4){
      assert.deepEqual(store.options[0].drop,{median:20000,percent:25})
      assert.equal(store.options[1].drop,undefined)
      assert.equal(store.drop,undefined)
      assert.equal(feeds[b].items.rp6.options[0].drop,undefined)
    }
    previous=recordPrices(previous,d,feeds)
  }
  const key=a+'products/rp6?variant=1'
  const series=priceSeries(d,[previous],retailers,new Set(),2,'',key)
  assert.deepEqual(series.map(s=>[s.url,s.low,s.high,s.points.length]),[[a,15000,20000,3]])
  assert.deepEqual(priceSeries(d,[previous],retailers,new Set([a]),0,'',key),[])
  assert.equal(previous.variants[a+'products/edition?variant=3'].length,4)
  assert.notEqual(variantKey({url:a},{name:'Blue'}),variantKey({url:a},{name:'Red'}))
})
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

test('accessory prices stay separate by product and model and ignore duplicate or failed checks',()=>{
  const device={...d,url:a+'products/rp6'}
  const grip=a+'products/grip',bag=a+'products/bag'
  const run=(previous,t,price,stock='In stock',failed=false)=>{
    const data=feed(a,t)
    data.failed=failed
    const item={checked:new Date(t).toISOString(),stock,price}
    data.items[d.id].accessories=[{...item,url:grip},{...item,url:bag,price:30},{...item,url:b+'products/grip'}]
    return recordPrices(previous,device,{[a]:data})
  }
  const one=run(null,1,15)
  const two=run(one,2,10,'Sold out')
  const last=run(run(run(two,2,9),3,8,'In stock',true),4,12.50)
  assert.deepEqual(Object.keys(last.accessories),[grip,bag])
  assert.deepEqual(last.accessories[grip],[[1,1500,'In stock'],[2,1000,'Sold out'],[4,1250,'In stock']])
  const series=(url,disabled=new Set(),since=0,model=device)=>priceSeries(model,[one,last],retailers,disabled,since,url)
  const [row]=series(grip)
  assert.deepEqual([row.low,row.high,row.points.length],[1250,1500,3])
  assert.equal(series(grip,new Set(),3)[0].points.length,1)
  assert.equal(series(bag)[0].last[1],3000)
  assert.equal(series('')[0].last[1],14999)
  assert.deepEqual(series(grip,new Set([a])),[])
  assert.deepEqual(series(grip,new Set(),0,{...device,name:'Pocket 7'}),[])
})

test('existing archives gain the two original accessory checks once and keep new inventory checks',async t=>{
  const root=await mkdtemp(join(tmpdir(),'tinythumbs-extras-'))
  t.after(()=>rm(root,{recursive:true,force:true}))
  const device=JSON.parse(await readFile('data/devices.json')).find(d=>d.id==='retroid-pocket-6')
  const url=new URL(device.url).origin+'/'
  const seed=JSON.parse(await readFile('data/accessory-seed.json'))[device.id]
  const product=Object.keys(seed.accessories)[0]
  const prior={model:deviceKey(device),stores:{[url]:[[1,24400,'In stock']]}}
  const time=seed.accessories[product].at(-1)[0]+3600000
  const offer={model:prior.model,checked:new Date(time).toISOString(),price:244,stock:'In stock',url:device.url}
  offer.accessories=[{...offer,url:product,price:12}]
  const tick=()=>saveHistory([device],{[url]:{items:{[device.id]:offer}}},{[device.id]:prior},root)
  await tick()
  await tick()
  const record=JSON.parse(await readFile(join(root,historyFile(device))))
  assert.equal(record.stores[url].length,2)
  assert.deepEqual(record.accessories[product],[...seed.accessories[product],[time,1200,'In stock']])
})
