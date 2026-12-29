import test from 'node:test'
import assert from 'node:assert/strict'
import {benchmarks,withChip,inferChip} from '../benchmarks.js'
import {refreshBenchmarks,productChip,selectRun,openScores,directory} from '../scripts/benchmarks.js'

const date='2026-12-29',now=Date.parse(date)
const device={id:'a',brand:'Example',name:'Pocket',chip:'Snapdragon 8 Gen 3',url:'https://example.org/products/pocket'}
const name='Qualcomm '+device.chip,slug='qualcomm-snapdragon-8-gen-3'
const csv='rank,name,brand,url,inno_score\n1,'+name+',Qualcomm,https://innoreviews.com/soc/'+slug+',99'
const chart=(label,n)=>`<h3>${label}</h3><ul><li>Qualcomm Snapdragon 8 Gen 3 Plus 9,999</li><li><span>${name}</span><b>${n}</b> Top 4%</li></ul>`
const html=chart('Geekbench 6 (single)','2,100')+chart('Geekbench 6 (multi)','6,000')+chart('3DMark Wild Life Extreme','4,300')
const options={now,wait:async()=>{},token:''}
const result=(overrides={})=>({id:400,description:'Example Pocket',is_visible:true,
  document:{valid:1,version:'Geekbench 6.7.1',score:4500,compute_api:'Vulkan',...overrides}})

test('new listings inherit both scores only when the chipset is unambiguous',()=>{
  assert.equal(productChip({title:'AYANEO Pocket S2 Pro G3 Gen3'}),'Snapdragon G3 Gen 3')
  assert.equal(productChip({title:'KONKR Pocket FIT 8 Elite'}),'Snapdragon 8 Elite')
  assert.equal(productChip({title:'New handheld',body_html:'<b>Qualcomm Snapdragon® 8 Gen 2</b>'}),'Snapdragon 8 Gen 2')
  assert.equal(inferChip('Snapdragon 865 vs Snapdragon 8 Gen 2'),undefined)
  assert.equal(inferChip('Snapdragon 8 Gen 2 / Snapdragon 865'),undefined)
  const hints={a:{model:'Example Pocket',url:device.url,chip:'Snapdragon 865'}}
  const unknown={...device,chip:'Unknown'}
  assert.equal(withChip(device,hints).chip,device.chip)
  assert.equal(withChip({...unknown,name:'Different'},hints).chip,'Unknown')
  assert.equal(benchmarks(withChip(unknown,hints).chip)[0].overall,1000)
})
test('public data requires a unique exact match, ignores adjacent devices and keeps 3DMark separate',async()=>{
  assert.equal(directory([csv,csv].join('\n')).get('snapdragon8gen3'),null)
  assert.equal(openScores(html,{name:name+' Pro',slug},date),undefined)
  assert.equal(openScores(html.replaceAll('Top 4%','Bottom 23%'),{name,slug},date).wild,4300)
  const calls=[]
  const load=async (url,secret)=>{calls.push(url);assert.equal(secret,undefined);return url.endsWith('.csv')?csv:html}
  const data=await refreshBenchmarks([device,{...device,name:'Other'}],{},{...options,load})
  assert.equal(calls.length,2)
  const [b]=benchmarks(device.chip,data)
  assert.equal(b.single,2100)
  assert.equal(b.multi,6000)
  assert.equal(b.wild,4300)
  assert.equal(b.overall,undefined)
  assert.equal(b.gpu,undefined)
  assert.equal(b.openUrl,'https://innoreviews.com/soc/'+slug)
  await refreshBenchmarks([device],data,{...options,load})
  assert.equal(calls.length,3)
  assert.deepEqual(await refreshBenchmarks([device],data,{...options,now:now+8*86400000,load:async()=>{throw Error()}}),data)
})
test('Vulkan accepts matching public Geekbench 6 runs only and uses a median sample',()=>{
  const select=data=>selectRun({data},'gpu','Example Pocket',device.chip)
  assert.equal(select([result({compute_api:'OpenCL'}),result({version:'Geekbench 7'}),result({valid:0}),
    {...result(),is_visible:false},{...result(),description:'Example Pocket Pro'}]),undefined)
  assert.equal(select([result(),result({score:500}),result({score:49000})]).score,4500)
})
test('a new chip can receive both runs in one refresh and curated numbers are protected',async()=>{
  const load=async(url,secret)=>{
    if(url.endsWith('.csv'))return csv
    if(!url.includes('/api/'))return html
    assert.equal(secret,'test-only')
    assert.equal(new URL(url).host,'browser.geekbench.com')
    return JSON.stringify({data:[url.includes('/gpu_v6/')?result():result({score:2000,multicore_score:6500})]})
  }
  const data=await refreshBenchmarks([device],{},{...options,load,token:'test-only'})
  const [run]=benchmarks(device.chip,data)
  assert.equal(run.single,2000)
  assert.equal(run.gpu,4500)
  assert.ok(run.overall>0)
  assert.ok(!JSON.stringify(data).includes('test-only'))
  const [existing]=benchmarks('Snapdragon 865',{snapdragon865:data.snapdragon8gen3})
  assert.equal(existing.overall,1000)
  assert.equal(existing.gpu,3455)
})
