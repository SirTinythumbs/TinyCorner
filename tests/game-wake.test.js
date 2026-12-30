import test from 'node:test'
import assert from 'node:assert/strict'
import {gameWakeLock} from '../assets/game-wake.js'

function sentinel(){
  return Object.assign(new EventTarget(),{released:false,async release(){
    this.released=true
    this.dispatchEvent(new Event('release'))
  }})
}
test('one screen lock per active player, reacquired after release',async()=>{
  const locks=[]
  const sync=gameWakeLock({async request(kind){
    assert.equal(kind,'screen')
    const lock=sentinel()
    locks.push(lock)
    return lock
  }},()=>{})
  await Promise.all([sync(true),sync(true)])
  await sync(true)
  assert.equal(locks.length,1)
  await sync(false)
  assert.ok(locks[0].released)
  await sync(true)
  await locks[1].release()
  await sync(true)
  assert.equal(locks.length,3)
  await sync(false)
  assert.ok(locks[2].released)
})
test('closing before a pending request resolves releases the late lock',async()=>{
  const lock=sentinel()
  const sync=gameWakeLock({request:async()=>lock},()=>{})
  await Promise.all([sync(true),sync(false)])
  assert.ok(lock.released)
})
test('unsupported browsers and power-saving restrictions do not interrupt play',async()=>{
  for(const api of [undefined,{request:async()=>{throw Error('denied')}}]){
    let status
    const sync=gameWakeLock(api,text=>{status=text})
    await sync(true)
    assert.match(status,/unavailable/)
    await sync(false)
    assert.equal(status,'')
  }
})
