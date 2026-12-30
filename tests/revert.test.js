import test from 'node:test'
import assert from 'node:assert/strict'
import {combine,planRevert} from '../lib.js'
import {homeModels} from '../assets/home-consoles.js'

const base=[{id:'handheld',brand:'Test',name:'Original'}]
const home=homeModels().find(d=>d.id==='home-am01')
const automatic={id:'auto-testmini',brand:'Test',name:'Mini'}
const originals={base,homeModels,handheldModels:edits=>combine(base,[automatic],edits,[])}
const edits=[{...base[0],name:'Edited'},{...home,home:true,name:'Renamed'},
  {...automatic,name:'Modified'},{id:'custom-one',brand:'Test',name:'One'},
  {id:'home-custom-two',brand:'Test',name:'Two',home:true}]
const state={edits,removed:[],reviews:[{device:home.id,score:9}]}

test('revert targets one ID even after renaming and leaves the input untouched',()=>{
  const before=structuredClone(state)
  for(const device of [base[0],home,automatic]){
    const plan=planRevert(state,device.id,originals)
    assert.equal(plan.original.name,device.name)
    assert.deepEqual(plan.remaining,before.edits.filter(d=>d.id!==device.id))
    assert.equal(planRevert({...state,edits:plan.remaining},device.id,originals),null)
  }
  assert.deepEqual(state,before)
})

test('revert excludes additions, removed records and expired discoveries',()=>{
  for(const id of ['custom-one','home-custom-two','unknown']){
    assert.equal(planRevert(state,id,originals),null)
  }
  assert.equal(planRevert({...state,removed:[home.id]},home.id,originals),null)
  assert.equal(planRevert(state,automatic.id,{...originals,handheldModels:()=>[]}),null)
})
