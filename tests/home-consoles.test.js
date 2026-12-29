import assert from 'node:assert/strict'
import test from 'node:test'
import {access} from 'node:fs/promises'
import {homeCatalog,homeMatches,homeText,homeGroups,homeModels,systems} from '../assets/home-consoles.js'
import {deviceKey,combine} from '../lib.js'
import {catalogFilter,searchCriteria,resultCounts} from '../assets/find.js'

const win={id:'anbernic-win600',brand:'Anbernic',name:'Win600',price:249,stock:'Backorder',chip:'AMD Athlon Silver',os:'Windows',reviews:[],url:'https://anbernic.com/products/new-anbernic-win600'}
// The budget and availability filters need a current store observation.
const checked='2026-12-29T12:00:00Z',feeds={}
for(const d of systems.filter(d=>['AM02','Steam Machine'].includes(d.name))){
  const root=new URL(d.url).origin+'/'
  const feed=feeds[root]??={items:{}}
  feed.items[d.id]={url:d.url,model:deviceKey(d),checked,price:d.name==='AM02'?699:1099,stock:'Sold out'}
}
const home=homeCatalog([win],[],[],{feeds,now:Date.parse(checked)})
const search=fields=>home.filter(catalogFilter(searchCriteria(new Map(Object.entries({terms:'',scope:'consoles',...fields}))),homeText,homeMatches))

test('each home device has local artwork and direct review links',async()=>{
  assert.equal(home.length,24)
  for(const d of home){
    const ext=d.id===win.id?'webp':d.brand==='Valve'?'jpg':'png'
    if(!d.retro)await access(new URL('../assets/devices/'+d.id+'.'+ext,import.meta.url))
    if(d.id!==win.id)await access(new URL('../assets/devices/'+d.id+'-photo.webp',import.meta.url))
    assert.ok(d.reviews.length>=2)
    assert.equal(new Set(d.reviews.map(r=>r.url)).size,d.reviews.length)
    assert.ok(d.reviews.every(r=>new URL(r.url).protocol==='https:'))
    assert.ok(d.reviews.some(r=>r.url.includes('youtube.com/watch?v=')))
  }
})

test('home filters combine and include high budgets with no upper limit by default',()=>{
  assert.equal(search({'Form factor':'Mini PC'}).length,4)
  assert.equal(search({terms:'steam machine','Operating system':'SteamOS'})[0].brand,'Valve')
  assert.deepEqual(search({terms:'ryzen',Brand:'AYANEO',Budget:'750',Availability:'Sold out'}).map(d=>d.name),['AM02'])
  assert.equal(search({terms:'Steam Machine',Budget:'1000'}).length,0)
  assert.equal(search({'Screen layout':'TV / monitor'}).length,22)
  assert.equal(search({'Form factor':'Dockable PC',Availability:'Backorder'})[0].price,win.price)
})

test('one WIN600 counts once across sections and follows catalog removal',()=>{
  const rows={catalog:[win],home,handhelds:[win],consoles:search({terms:'win600'})}
  assert.deepEqual(resultCounts('all',rows),[1,24])
  assert.deepEqual(resultCounts('handhelds',rows),[1,1])
  assert.deepEqual(resultCounts('consoles',rows),[1,24])
  assert.equal(homeCatalog([]).some(d=>d.id===win.id),false)
})

test('matching active reviews respect model boundaries and source preferences',()=>{
  const sources=[{name:'ETA PRIME',active:false},{name:'Reviewer',id:'a',active:true}]
  const story={title:'AYANEO AM01S review',source:'a',url:'https://example.org/review'}
  const devices=homeCatalog([],sources,[story,story,{...story,url:'javascript:bad'}])
  const links=d=>devices.find(item=>item.name===d).reviews
  assert.equal(links('AM01S').filter(r=>r.url===story.url).length,1)
  assert.ok(!links('AM01').some(r=>r.url===story.url))
  assert.ok(!links('AM01S').some(r=>r.publisher==='ETA PRIME'))
  assert.ok(links('AM01S').every(r=>r.url.startsWith('https:')))
})

test('console launch prices stay separate from live store offers',()=>{
  assert.deepEqual(search({terms:'PS5'}).map(d=>d.name),['PlayStation 5','PlayStation 5 Pro'])
  assert.deepEqual(search({Brand:'Microsoft'}).map(d=>d.name),['Xbox One X','Xbox Series S','Xbox Series X'])
  assert.equal(search({Brand:'Sony'}).length,3)
  for(const d of home.filter(d=>d.launchPrice)){
    assert.equal(d.price,null)
    assert.deepEqual(d.shopping,[])
    assert.ok(d.photoSource.startsWith('https://'))
  }
})

test('sidebar uses console hardware, review types and the selected upper price bound',()=>{
  const groups=homeGroups(home,{Availability:[], 'Review score':['Any score']})
  assert.ok(groups.Graphics.includes('Radeon Vega 8'))
  assert.ok(groups.Chipset.includes('AMD Zen 4 · 6 cores'))
  const filter=(filters,range=[0,1500])=>home.filter(catalogFilter({query:'',range,ceiling:1500,filters},homeText,homeMatches))
  assert.deepEqual(filter({'Launch year':['2024'],Brand:['Sony'],Coverage:['Video']}).map(d=>d.name),['PlayStation 5 Pro'])
  assert.deepEqual(filter({Graphics:['Radeon Vega 8']}).map(d=>d.name),['AM01'])
  assert.deepEqual(filter({},[0,600]).map(d=>d.id),[win.id])
  assert.deepEqual(filter({},[700,1500]).map(d=>d.name),['Steam Machine'])
  assert.equal(filter({}).length,home.length)
})

test('scores deduplicate source URLs, exclude guides and follow publisher settings',()=>{
  const d=systems.find(d=>d.id==='home-ps5')
  const source={id:'tr',name:'TechRadar',active:true}
  const ratings={[d.reviews[0].url]:{score:9}}
  const personal=[{device:d.id,source:'tr',manual:true,url:'https://example.org/test',score:7},
    {device:d.id,source:'tr',manual:true,url:'https://example.org/guide',kind:'Setup guide',score:10}]
  const device=()=>homeCatalog([],[source],[],{ratings,personal,models:[d]})[0]
  assert.equal(device().count,2)
  assert.equal(device().score,8)
  assert.ok(homeMatches(device(),'Review score','8 and up'))
  source.active=false
  assert.equal(device().score,null)
})

test('owner edits, removals and restoration stay separate from handheld overrides',()=>{
  const extra={home:true,manual:true,id:'home-custom-example',name:'Test (+)',brand:'Example',chip:'Unknown',
    url:'https://example.com/products/test',price:200,stock:'In stock',checked}
  const original=systems[0]
  const edits=[extra,{home:true,id:original.id,chip:'Edited',reviews:[]}]
  assert.deepEqual(combine([win],[],edits,[]),[win])
  const models=homeModels({edits,removed:[original.id]})
  assert.ok(!models.some(d=>d.id===original.id))
  assert.equal(homeCatalog([],[],[],{models}).find(d=>d.id===extra.id).price,200)
  const restored=homeModels({edits}).find(d=>d.id===original.id)
  assert.equal(restored.chip,'Edited')
  assert.deepEqual(restored.reviews,original.reviews)
})
