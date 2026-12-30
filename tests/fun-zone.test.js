import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {fortuneState,nextFortune} from '../assets/fortune-gacha.js'
import {games,gameById} from '../assets/fun-zone.js'
import {cartridgeBytes,playerSettings} from '../assets/snes.js'

test('SuperTinyBoy keeps player preferences across launches without storing game data',()=>{
  const entries=new Map()
  const storage=()=>({getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value)})
  const prefs={
    volume:.3,muted:true,scanlines:true,ports:[1,0,null,null],
    controls:{0:{8:{value:75,value2:'BUTTON_1'}},1:{3:{value:0,value2:''}},2:{},3:{}},
    'virtual-gamepad':'enabled','virtual-gamepad-left-handed-mode':'disabled'
  }
  playerSettings(storage).save({...prefs,cheats:['ignore'],rom:'ignore',other:'ignore'})
  assert.deepEqual(playerSettings(storage).read(),prefs)
  assert.deepEqual([...entries.keys()],['tt.superTinyBoy.v1'])
  const cleared={volume:0,muted:true,scanlines:false,controls:{0:{},1:{},2:{},3:{}}}
  playerSettings(storage).save(cleared)
  assert.deepEqual(playerSettings(storage).read(),cleared)
})

test('SuperTinyBoy handles malformed preferences and blocked storage',()=>{
  const defaults={volume:.5,muted:false,scanlines:false}
  for(const raw of ['{','null','{"volume":"loud","scanlines":1,"controls":{"0":{}},"ports":[99]}']){
    assert.deepEqual(playerSettings(()=>({getItem:()=>raw})).read(),defaults)
  }
  const blocked=playerSettings(()=>{throw Error('blocked')})
  assert.deepEqual(blocked.read(),defaults)
  blocked.save({volume:2,scanlines:true})
  assert.deepEqual(blocked.read(),{...defaults,volume:1,scanlines:true})
})

test('controller assignments follow browser ports when controllers connect after launch',()=>{
  const script=readFileSync(new URL('../assets/snes-player.js',import.meta.url),'utf8')
  const context={window:new EventTarget()}
  runInNewContext(script,context)
  const emulator={
    gamepad:{gamepads:[]},gamepadLabels:Array.from({length:4},()=>new EventTarget()),
    gamepadSelection:['','','',''],updateGamepadLabels(){},saveSettings(){}
  }
  const settings={ports:[1,0,null,null]}
  context.rememberGamepads(emulator,settings)
  emulator.gamepad.gamepads.push({index:0,id:'Controller'})
  emulator.gamepadSelection[0]='Controller_0'
  emulator.updateGamepadLabels()
  assert.deepEqual(emulator.gamepadSelection,['','Controller_0','',''])
  emulator.gamepadSelection.splice(1,2,'','Controller_0')
  emulator.gamepadLabels[2].dispatchEvent(new Event('change'))
  assert.deepEqual(settings.ports,[null,null,0,null])
})

test('the Bust-A-Move tile has a playable cartridge path with an intact US ROM header',()=>{
  assert.equal(gameById('bustamove').snes,true)
  const rom=readFileSync(new URL('../assets/bust-a-move.sfc',import.meta.url))
  assert.equal(rom.length,524288)
  assert.equal(rom.toString('ascii',0x7fc0,0x7fd5).trim(),'BUST-A-MOVE')
  assert.equal(rom.readUInt16LE(0x7fde),rom.reduce((sum,byte)=>sum+byte,0)&0xffff)
})

test('SNES cartridges support raw banks and a 512-byte copier header',()=>{
  const bank=new Uint8Array(32768)
  bank[0]=0x78
  const headered=new Uint8Array(512+bank.length)
  headered.set(bank,512)
  assert.equal(cartridgeBytes(bank.buffer),bank.buffer)
  assert.deepEqual(cartridgeBytes(headered.buffer),bank.buffer)
  for(const length of [0,512,32767,32769,9*1024*1024]){
    assert.throws(()=>cartridgeBytes(new ArrayBuffer(length)),/SNES ROM/)
  }
})

test('the site and preview both allow every curated game player',()=>{
  assert.equal(gameById('smush').embed,'https://www.hankgreen.com/smush/')
  assert.equal(gameById('bloons4').embed,'https://www.addictinggames.com/embed/html5-games/20543')
  assert.equal(new Set(games.map(game=>game.id)).size,games.length)
  const players=games.filter(game=>game.embed).map(game=>new URL(game.embed))
  for(const path of ['../index.html','../server.js']){
    const source=readFileSync(new URL(path,import.meta.url),'utf8')
    const allowed=source.match(/frame-src ([^;]+)/)[1].split(/\s+/)
    assert.ok(allowed.includes("'self'"))
    for(const player of players){
      assert.equal(player.protocol,'https:')
      assert.ok(allowed.includes(player.origin),`${path} blocks ${player.origin}`)
    }
  }
})

test('a restored fortune survives a round trip and damaged storage cannot break the machine',()=>{
  const saved={last:7,draws:123}
  assert.deepEqual(fortuneState(JSON.parse(JSON.stringify(saved))),saved)
  for(const value of [null,undefined,{},'corrupt',{last:20,draws:-1},{last:NaN,draws:Infinity}]){
    assert.deepEqual(fortuneState(value),{draws:0,last:-1})
  }
})

test('each draw can select every fortune except the previous one, with equal probability',()=>{
  for(let previous=-1;previous<20;previous++){
    const choices=20-Number(previous>=0)
    const picks=Array.from({length:choices},(_,i)=>nextFortune(previous,20,()=>(i+.5)/choices))
    assert.equal(new Set(picks).size,choices)
    assert.ok(picks.every(value=>value>=0&&value<20&&value!==previous))
  }
})
