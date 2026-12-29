import test from 'node:test'
import assert from 'node:assert/strict'
import {catalogView,visibleBookmarks} from '../live.js'
import {combine} from '../lib.js'
import {cacheCatalog} from '../supabase/functions/tinycorner/cache.js'

test('visitor revisions carry additions, edits, removals and restores before any feed import',async()=>{
  const original={id:'custom-example',brand:'Example',name:'Pocket',price:90}
  const edited={...original,name:'Pocket Plus',price:99}
  const saved=new Set([original.id])
  let cache
  const write=async(method,path,body)=>{
    if(method==='GET')return cache?[cache]:[]
    assert.equal(method,'POST')
    assert.notEqual(cache?.revision,body.revision)
    cache=structuredClone(body)
  }
  async function publish(device,removed=[]){
    await cacheCatalog({edits:[device],removed,sources:[],reviews:[]},'example',write)
    const state=cache.catalog
    const devices=combine([],[],state.edits,state.removed)
    return Object.fromEntries(devices.map(d=>[d.id,d]))
  }
  const added=await publish(original)
  assert.deepEqual(added[original.id],original)
  const changed=await publish(edited)
  assert.deepEqual(changed[original.id],edited)
  assert.equal(catalogView('detail',original.id,changed,[]),'detail')
  const removed=await publish(edited,[original.id])
  assert.equal(catalogView('detail',original.id,removed,[]),'dismiss')
  assert.equal(visibleBookmarks(saved,removed),0)
  assert.equal(visibleBookmarks(saved,await publish(edited)),1)
})

test('comparisons require two remaining devices and editors always defer',()=>{
  assert.equal(catalogView('comparison',null,{},['first','second']),'comparison')
  assert.equal(catalogView('comparison',null,{},['first']),'dismiss')
  assert.equal(catalogView('',null,{},[]),'defer')
})

test('public revisions keep Info edits and blank sections without private fields',async()=>{
  const base={edits:[],removed:[],sources:[],reviews:[]}
  for(const state of [base,{...base,about:'Welcome!\n🎮',assetSources:'## Icons',aiDisclaimer:'AI use'},{...base,about:'',assetSources:'',aiDisclaimer:''}]){
    let catalog
    await cacheCatalog({...state,ticket:'private'},'revision',async(method,path,data)=>{
      if(method==='GET')return []
      catalog=data.catalog
    })
    assert.deepEqual(catalog,state)
  }
})
