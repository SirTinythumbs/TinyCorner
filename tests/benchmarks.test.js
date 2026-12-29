import test from 'node:test'
import assert from 'node:assert/strict'
import {benchmarks,chipsetScore} from '../benchmarks.js'

test('overall combines CPU and Vulkan with a fixed reference across comparisons',()=>{
  const [duo]=benchmarks('Dragonwing Q-7790')
  assert.equal(duo.single,1326)
  assert.equal(duo.multi,3544)
  assert.equal(duo.cpu,Math.round(Math.sqrt(1326*3544)))
  assert.equal(duo.gpu,6701)
  assert.equal(duo.gpuUrl,'https://browser.geekbench.com/v6/compute/7002733')
  assert.equal(duo.gpuDevice,'Retroid Pocket Duo')
  assert.equal(duo.overall,Math.round(1000*Math.sqrt(Math.sqrt(1326*3544/(1210*3525))*6701/3455)))
  assert.equal(benchmarks('Snapdragon 865')[0].overall,1000)
  assert.equal(duo.url,'https://browser.geekbench.com/v6/cpu/19557646')
  assert.deepEqual(benchmarks('Snapdragon 865 / 8 Gen 2'),[
    ...benchmarks('Snapdragon 865'),...benchmarks('Qualcomm Snapdragon 8 Gen 2')
  ])
})
test('CPU and GPU contribute equally and incomplete scores are never ranked',()=>{
  assert.equal(chipsetScore(1210,3525,3455*4),2000)
  assert.equal(chipsetScore(1210*4,3525*4,3455),2000)
  for(const bad of [undefined,null,NaN,0,-100,Infinity]){
    assert.equal(chipsetScore(1210,3525,bad),undefined)
    assert.equal(chipsetScore(bad,3525,3455),undefined)
  }
  const [cpuOnly]=benchmarks('Allwinner H700')
  assert.ok(cpuOnly.cpu>0)
  assert.equal(cpuOnly.overall,undefined)
  assert.equal(cpuOnly.gpuUrl,undefined)
  const [differentDevice]=benchmarks('Helio G99')
  assert.notEqual(differentDevice.device,differentDevice.gpuDevice)
})
test('every listed configuration gets its own result or an explicit gap',()=>{
  for(const chip of ['Snapdragon 662 / 865','Dimensity 900 / 1100','Unisoc T618 / RK3576']){
    const runs=benchmarks(chip)
    assert.equal(runs.length,2)
    assert.ok(runs.every(r=>r.overall>0 && r.url))
    assert.notEqual(runs[0].url,runs[1].url)
  }
  assert.deepEqual(benchmarks('Unannounced'),[{name:'Unannounced'}])
  assert.equal(benchmarks('Snapdragon 865 / TBA')[1].overall,undefined)
  assert.equal(benchmarks('Rockchip RK3326')[0].url,undefined)
})
