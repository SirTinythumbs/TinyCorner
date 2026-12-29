import test from 'node:test'
import assert from 'node:assert/strict'
import {catalogFilter,searchCriteria,externalSearch} from '../assets/find.js'

test('quick search narrows by all selected fields and includes the budget boundary',()=>{
  const data=new Map(Object.entries({terms:'  pocket 6 ',Brand:'Retroid',Budget:'250',Availability:'In stock'}))
  const state=searchCriteria(data)
  const match=catalogFilter(state,d=>d.name,(d,key,value)=>d[key]===value)
  const d={name:'Retroid Pocket 6',price:250,Brand:'Retroid',Availability:'In stock'}
  assert.ok(match(d))
  for(const change of [{price:251},{price:null},{Brand:'Other'},{Availability:'Sold out'},{name:'Pocket 5'}]){
    assert.ok(!match({...d,...change}))
  }
  const reset=searchCriteria(new Map([['terms','']]))
  assert.ok(catalogFilter(reset,d=>d.name,()=>false)({...d,price:null}))
})
test('external links encode terms and use enabled sources only',()=>{
  const state=searchCriteria(new Map([['terms','Mini + & Pro'],['Budget','100']]))
  const links=externalSearch(state,[
    {name:'Channel',url:'https://www.youtube.com/@TechDweeb',active:true},
    {name:'Blog',url:'https://example.com/',active:true},
    {name:'Hidden',url:'https://example.org/',active:false}
  ])
  assert.deepEqual(links.map(([name])=>name),['Google','YouTube','Reddit','Channel','Blog'])
  assert.equal(new URL(links[3][1]).searchParams.get('query'),'Mini + & Pro up to $100')
  assert.equal(new URL(links[4][1]).searchParams.get('q'),'site:example.com Mini + & Pro up to $100')
})
