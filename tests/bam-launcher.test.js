import test from 'node:test'
import assert from 'node:assert/strict'
import {bamWeb,connectBam} from '../assets/bam-launcher.js'
import {scores} from '../assets/bam-scores.js?v=1'
import {gameById,bamWindowSize} from '../assets/fun-zone.js'

test('the Web Edition starts with a 4:3 frame above its control strip',()=>{
  const measure=w=>({width:32,height:w<740?112:92})
  for(const [width,height] of [[832,760],[960,600],[712,700]]){
    const size=bamWindowSize(width,height,400,measure)
    const chrome=measure(size.width)
    assert.equal((size.width-chrome.width)*3,(size.height-chrome.height-39)*4)
    assert.ok(size.width<=width&&size.height<=height)
  }
})

test('Web Edition uses the published iframe alongside the independent SNES cartridge',()=>{
  assert.equal(gameById('bamweb').embed,'https://sirtinythumbs.github.io/Web_Decomps/games/bust-a-move/')
  assert.equal(gameById('bustamove').snes,true)
  assert.ok(!bamWeb.rom)
})

test('only the active game frame shares the launcher identity and updates its best rank',async t=>{
  const originalFetch=globalThis.fetch
  t.after(()=>{globalThis.fetch=originalFetch;delete globalThis.window})
  globalThis.window=new EventTarget()
  const requests=[]
  const best={name:'Test',rank:14,score:12340,round:3}
  globalThis.fetch=async(url,options)=>{
    const body=JSON.parse(options.body)
    requests.push(body)
    return Response.json({entries:[],personalBest:body.run?best:null})
  }
  await scores()
  const frame={contentWindow:{}}
  const disconnect=connectBam(frame)
  let report,reply
  window.addEventListener('tinycade:bam-board',e=>{report=e.detail})
  const result=new Promise(resolve=>{reply=resolve})
  function send(origin,source){
    const event=Object.assign(new Event('message'),{origin,source,
      data:{type:'tinycade:bam-scores',run:{score:12340}},
      ports:[{postMessage:reply,close(){}}]})
    window.dispatchEvent(event)
  }
  const origin=new URL(bamWeb.embed).origin
  send('https://example.org',frame.contentWindow)
  send(origin,{})
  assert.equal(requests.length,1)
  send(origin,frame.contentWindow)
  const board=await result
  assert.deepEqual(board.personalBest,best)
  assert.deepEqual(report,board)
  assert.equal(requests[0].player,requests[1].player)
  assert.equal(board.player,undefined)
  disconnect()
  send(origin,frame.contentWindow)
  assert.equal(requests.length,2)
})
