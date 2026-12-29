import test from 'node:test'
import assert from 'node:assert/strict'
import {budgetValue,catalogFilter,searchCriteria,externalSearch,catalogSettings} from '../assets/find.js'

test('reset selects Any price in every scope and preserves an explicit console budget on restore',()=>{
  for(const scope of ['all','handhelds','consoles']){
    const budget=budgetValue(scope,undefined)
    assert.equal(budget,'')
    const reset=searchCriteria(new Map([['scope',scope],['terms',''],['Budget',budget]]))
    assert.equal(budgetValue(scope,reset.range),'')
    const matches=catalogFilter(reset,()=>'',()=>true)
    assert.ok(matches({price:899})&&matches({price:null}))
  }
  assert.equal(budgetValue('consoles',[0,600]),'600')
})

test('window catalog preferences round-trip and discard obsolete filters and invalid prices',()=>{
  const groups={Brand:['AYN','Anbernic'],Availability:['In stock']}
  const load=(state,max)=>catalogSettings(state,groups,['Featured','Top rated'],max,'grid')
  const saved={query:'pocket',view:'list',sort:'Top rated',range:[35,750],expanded:true,
    filters:{Brand:['AYN','Anbernic'],Availability:['In stock']}}
  assert.deepEqual(load(JSON.parse(JSON.stringify(saved)),1500),saved)
  const cleaned=load({...saved,sort:'old',filters:{Brand:['AYN','old'],Stale:['Unlisted']}},600)
  assert.deepEqual(cleaned.filters,{Brand:['AYN']})
  assert.deepEqual(cleaned.range,[0,600])
  assert.equal(cleaned.sort,'Featured')
  assert.deepEqual(load({range:[100,0]},600).range,[0,600])
})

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
