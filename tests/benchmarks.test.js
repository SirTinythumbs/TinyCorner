import test from 'node:test'
import assert from 'node:assert/strict'
import {benchmarks} from '../benchmarks.js'

test('overall uses both CPU scores and does not change with comparison partners',()=>{
  const [duo]=benchmarks('Dragonwing Q-7790')
  assert.equal(duo.single,1326)
  assert.equal(duo.multi,3544)
  assert.equal(duo.overall,Math.round(Math.sqrt(1326*3544)))
  assert.equal(duo.url,'https://browser.geekbench.com/v6/cpu/19557646')
  assert.deepEqual(benchmarks('Snapdragon 865 / 8 Gen 2'),[
    ...benchmarks('Snapdragon 865'),...benchmarks('Qualcomm Snapdragon 8 Gen 2')
  ])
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
