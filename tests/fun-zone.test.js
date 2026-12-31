import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {fortuneState,nextFortune,randomArticle} from '../assets/fortune-gacha.js'
import {games,gameById,gameIcon,snesWindowSize} from '../assets/fun-zone.js'
import {cartridgeBytes,playerSettings} from '../assets/snes.js'
import {progressKey,quickState,validProgress} from '../assets/snes-progress.js'

test('SuperTinyBoy opens with a 4:3 display inside its frame and toolbar',()=>{
  const desktop=()=>({width:40,height:100})
  assert.deepEqual(snesWindowSize(916,760,400,desktop),{width:868,height:760})
  assert.deepEqual(snesWindowSize(790,760,400,desktop),{width:788,height:700})
  const wrapped=width=>({width:40,height:width<690?121:100})
  assert.deepEqual(snesWindowSize(820,592,400,wrapped),{width:572,height:592})
  assert.deepEqual(snesWindowSize(820,592,400,wrapped,true),{width:616,height:592})
  assert.deepEqual(snesWindowSize(400,235,400,wrapped),{width:400,height:463})
})

test('quick save and load isolate slots, cartridges and the close checkpoint',async()=>{
  const checkpoint={bytes:new ArrayBuffer(1),paused:true}
  const entries=new Map([['game',checkpoint]])
  const store=(key,save)=>save?entries.set(key,save):entries.get(key)
  const save=(slot,bytes)=>quickState('game',{action:'save',slot,bytes,paused:false},store)
  const read=(slot,key='game')=>quickState(key,{action:'load',slot},store)
  const load=async(slot,key)=>(await read(slot,key)).bytes
  assert.equal(await load(1),undefined)
  const first=new Uint8Array([1,2]).buffer,second=new Uint8Array([3,4]).buffer
  const {savedAt}=await save(1,first)
  assert.ok(savedAt>0&&savedAt<=Date.now())
  assert.equal((await read(1)).savedAt,savedAt)
  assert.equal((await read(4)).savedAt,null)
  entries.set('game:quick:4',{bytes:first,paused:true})
  assert.equal((await read(4)).savedAt,0)
  await save(4,second)
  assert.deepEqual(await load(1),first)
  assert.deepEqual(await load(4),second)
  assert.equal(await load(1,'other-game'),undefined)
  await save(1,second)
  await assert.rejects(save(1,new ArrayBuffer(0)))
  for(const slot of [0,5,9,10,1.1,'1']){
    await assert.rejects(load(slot))
    await assert.rejects(save(slot,first))
  }
  assert.deepEqual(await load(1),second)
  assert.equal(entries.get('game'),checkpoint)
})

test('bracket shortcuts respect custom mappings and use independent quick slots',async()=>{
  const script=readFileSync(new URL('../assets/snes-player.js',import.meta.url),'utf8')
  const window=new EventTarget(),messages=[],origin='https://example.org'
  const parent={postMessage:data=>messages.push(data)}
  const context={window,parent,location:{origin},queueMicrotask}
  runInNewContext(script,context)
  const bindings={24:{value:49,value2:'BUTTON_1'},25:{value:50}}
  const emulator={
    keyMap:{},defaultControllers:{0:{}},controls:{0:bindings},checkGamepadInputs(){},
    paused:false,displayMessage(){},gameManager:{getState:()=>new Uint8Array([1])}
  }
  context.mapQuickKeys(emulator)
  assert.deepEqual(bindings,{24:{value:219,value2:'BUTTON_1'},25:{value:221}})
  assert.equal(emulator.keyMap[219],'[')
  assert.equal(emulator.keyMap[221],']')
  bindings[24].value=75
  context.mapQuickKeys(emulator)
  assert.equal(bindings[24].value,75)
  const marked=[],notices=[]
  let selected='3'
  emulator.displayMessage=text=>notices.push(text)
  context.enableQuickStates(emulator,origin,{saveSlot:()=>selected,loadSlot:'1',mark:(...args)=>marked.push(args)})
  emulator.gameManager.quickSave('2')
  const result=data=>window.dispatchEvent(Object.assign(new Event('message'),{
    source:parent,origin,data:{type:'snes-quick-result',...data}
  }))
  result({savedAt:123})
  emulator.gameManager.quickLoad('3')
  result({savedAt:null})
  assert.deepEqual(messages.map(({action,slot})=>[action,slot]),[['save',3],['load',1]])
  assert.deepEqual(marked,[[3,123],[1,null]])
  selected='4'
  emulator.displayMessage('SET SAVE STATE SLOT TO 5')
  selected='1'
  await Promise.resolve()
  assert.equal(notices.at(-1),'Quick save slot 1.')
})

test('checkpoints are isolated by cartridge and ignore copier headers',async()=>{
  const rom=new Uint8Array(32768)
  const key=await progressKey(rom.buffer)
  const headered=new Uint8Array(rom.length+512)
  headered[0]=12
  assert.equal(await progressKey(cartridgeBytes(headered.buffer)),key)
  rom[10]=1
  assert.notEqual(await progressKey(rom.buffer),key)
  const bytes=new ArrayBuffer(512)
  assert.ok(validProgress({bytes,paused:true}))
  for(const bad of [null,{bytes},{bytes:[],paused:false},{bytes:new ArrayBuffer(0),paused:true},
    {bytes:new ArrayBuffer(8*1024*1024+1),paused:false}])assert.ok(!validProgress(bad))
})

test('the save prompt pauses, captures only on request and respects prior pause state',()=>{
  const script=readFileSync(new URL('../assets/snes-player.js',import.meta.url),'utf8')
  const window=new EventTarget(),messages=[]
  const parent={postMessage:data=>messages.push(data)}
  const context={window,parent,document:{hidden:false},location:{origin:'https://example.org'}}
  runInNewContext(script,context)
  const emulator={
    paused:false,pause(){this.paused=true},play(){this.paused=false},
    gameManager:{getState:()=>new Uint8Array([3,5,7])}
  }
  const origin='https://example.org'
  context.enableProgress(emulator,origin)
  const send=(data,source=parent)=>window.dispatchEvent(Object.assign(new Event('message'),{data,source,origin}))
  send('snes-save')
  send('snes-prompt',{})
  assert.equal(emulator.paused,false)
  send('snes-prompt')
  assert.equal(emulator.paused,true)
  send('snes-cancel')
  assert.equal(emulator.paused,false)
  assert.equal(messages.length,0)
  emulator.pause()
  send('snes-prompt')
  send('snes-save')
  assert.equal(messages.length,1)
  assert.equal(messages[0].paused,true)
  assert.deepEqual([...new Uint8Array(messages[0].bytes)],[3,5,7])
  send('snes-cancel')
  assert.equal(emulator.paused,true)
})

test('SuperTinyBoy keeps player preferences across launches without storing game data',()=>{
  const entries=new Map()
  const storage=()=>({getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value)})
  const prefs={
    volume:.3,muted:true,scanlines:true,slot:'2',loadSlot:'4',ports:[1,0,null,null],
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
  for(const raw of ['{','null','{"slot":"5","loadSlot":"9"}','{"volume":"loud","scanlines":1,"controls":{"0":{}},"ports":[99]}']){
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

test('SNES tiles launch the intended cartridges with intact checksums and distinct saves',async()=>{
  const titles={
    bustamove:'BUST-A-MOVE',tetrisdrmario:'TETRIS&Dr.MARIO',tetris2:'TETRIS 2',
    tmntfighters:'T.M.N.T.5',tmntiv:'T.M.N.T. 4',punchout:'Super Punch-Out!!',
    mariokart:'SUPER MARIO KART',nbajamte:'NBA JAM TOURNAMENT ED',fzero:'F-ZERO',
    dkccompetition:'DONKEY KONG COUNTRY'
  }
  const cartridges=games.filter(game=>game.snes),keys=new Set()
  assert.equal(cartridges.length,Object.keys(titles).length)
  for(const {id,rom} of cartridges){
    assert.match(rom,/^[a-z0-9-]+\.sfc$/)
    const file=readFileSync(new URL('../assets/'+rom,import.meta.url))
    const bytes=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength)
    assert.equal(cartridgeBytes(bytes),bytes)
    const header=[0x7fc0,0xffc0].find(offset=>file.toString('ascii',offset,offset+21).trim()===titles[id])
    assert.ok(header,id)
    const sum=(total,byte)=>total+byte
    let checksum=file.reduce(sum,0)
    // NBA Jam's final 1 MiB is mirrored to fill the 4 MiB address space.
    if(file.length===0x300000)checksum+=file.subarray(0x200000).reduce(sum,0)
    assert.equal(file.readUInt16LE(header+30),checksum&0xffff,id)
    keys.add(await progressKey(bytes))
  }
  assert.equal(keys.size,cartridges.length)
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

test('every game has its own local tile image and a recorded source',()=>{
  const sources=JSON.parse(readFileSync(new URL('../assets/game-icon-sources.json',import.meta.url),'utf8'))
  const images=games.map(game=>gameIcon(game.id))
  assert.equal(new Set(images).size,games.length)
  for(const image of images){
    assert.match(image,/^assets\/game-[a-z0-9]+\.(png|jpg)$/)
    const bytes=readFileSync(new URL('../'+image,import.meta.url))
    assert.equal(bytes.readUInt16BE(0),image.endsWith('.png')?0x8950:0xffd8)
    assert.equal(new URL(sources[image.slice('assets/game-'.length)]).protocol,'https:')
  }
})

test('Ecco starts in Home Bay without the host-controlled challenge pause',()=>{
  assert.equal(gameById('ecco').displayControls,true)
  assert.ok(!gameById('ecco').snes&&!gameById('ecco').rom)
  const player=new URL(gameById('ecco').embed)
  assert.equal(player.origin,'https://www.eccothedolphin.com')
  assert.equal(player.searchParams.get('state'),'homebay')
  assert.equal(player.searchParams.has('watch'),false)
})

test('the site and preview both allow every curated game player',()=>{
  assert.equal(gameById('timetravel').url,'https://www.addictinggames.com/puzzle/cut-the-rope-time-travel')
  assert.equal(gameById('timetravel').embed,'https://www.gameflare.com/embed/cut-the-rope-time-travel/')
  assert.equal(gameById('cuttherope').url,'https://www.addictinggames.com/puzzle/cut-the-rope')
  assert.equal(gameById('cuttherope').embed,'https://www.gameflare.com/embed/cut-the-rope/')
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

test('the article stays with its fortune and offline draws still get a title',async()=>{
  const article=await randomArticle(async()=>Response.json({query:{random:[{title:'Arcade game'}]}}))
  assert.equal(article,'Arcade game')
  const saved={last:2,draws:4,article}
  assert.deepEqual(fortuneState(saved),saved)
  assert.ok((await randomArticle(async()=>{throw Error('offline')})).length>0)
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
