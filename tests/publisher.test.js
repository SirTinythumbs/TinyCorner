import test from 'node:test'
import assert from 'node:assert/strict'
import {handle} from '../supabase/functions/tinycorner/index.js'

const owner={id:20562923}, repo={id:1515779035,owner,permissions:{push:true}}
const site='https://admin.tinythumbs.blog'
const file={sha:'a'.repeat(40),content:btoa(JSON.stringify({edits:[],removed:[]}))}
const state={edits:[],removed:[],reviews:[],sources:[{name:'🎮 日本'}]}
function setup(t,...queue){
  const writes=[],sessions=new Map()
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(url==='https://github.com/login/oauth/access_token')
      assert.equal(opts.body.get('redirect_uri'),site+'/')
    if(opts.method==='PUT'){
      assert.equal(url,'https://api.github.com/repos/SirTinythumbs/TinyCorner/contents/data/overrides.json')
      writes.push(JSON.parse(opts.body))
    }
    const response=queue.shift()
    return response instanceof Response?response:Response.json(response)
  })
  const store=async(op,id,value)=>{
    if(op==='config')return JSON.stringify({client_id:'test',client_secret:'mock-secret'})
    if(op==='start')sessions.set(id,value)
    if(op==='read')return sessions.get(id)
    if(op==='end')sessions.delete(id)
  }
  const call=(data,origin=site)=>handle(new Request('https://example.org',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(data)}),store)
  return {call,writes,sessions}
}
const auth={action:'login',code:'abcdefghij',verifier:'2'.repeat(64)}
test('only the HTTPS admin site can start an editor session',async()=>{
  const preflight=origin=>handle(new Request('https://example.org',{method:'OPTIONS',headers:{Origin:origin}}))
  const allowed=await preflight(site)
  assert.equal(allowed.status,204)
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'),site)
  for(const other of ['https://tinythumbs.blog','http://admin.tinythumbs.blog','https://www.tinythumbs.blog','https://sirtinythumbs.github.io'])
    assert.equal((await preflight(other)).status,403)
})
test('visitors, invalid sessions, bad origins and other GitHub users cannot publish',async t=>{
  const {call,writes,sessions}=setup(t,{access_token:'mock'},{id:7})
  assert.equal((await call({action:'save'})).status,401)
  assert.equal((await call({action:'save',ticket:'a'.repeat(64)})).status,401)
  assert.equal((await call(auth,'https://example.org')).status,403)
  assert.equal((await call(auth,'https://tinythumbs.blog')).status,403)
  assert.equal((await call(auth)).status,403)
  assert.equal(sessions.size,0)
  assert.equal(writes.length,0)
})
test('owner sessions support publishing, conflicts and logout without exposing GitHub credentials',async t=>{
  const {call,writes}=setup(t,{access_token:'mock-token'},owner,repo,file,owner,repo,{content:{sha:'b'.repeat(40)}},owner,repo,new Response(null,{status:409}))
  const logged=await (await call(auth)).json()
  assert.ok(logged.ticket)
  assert.ok(!JSON.stringify(logged).includes('mock-'))
  const data={action:'save',sha:file.sha,ticket:logged.ticket,state}
  assert.equal((await call(data)).status,200)
  assert.equal(writes[0].branch,'main')
  assert.equal(writes[0].sha,file.sha)
  assert.deepEqual(JSON.parse(Buffer.from(writes[0].content,'base64')),state)
  assert.equal((await call(data)).status,409)
  assert.equal((await call({action:'logout',ticket:logged.ticket})).status,200)
  assert.equal((await call(data)).status,401)
})
test('the owner is checked again on save',async t=>{
  const {call,writes}=setup(t,{access_token:'mock-token'},owner,repo,file,{id:9})
  const logged=await (await call(auth)).json()
  assert.equal((await call({action:'save',ticket:logged.ticket,state,sha:file.sha})).status,403)
  assert.equal(writes.length,0)
})

test('owner can publish shopping stores and remove the last store',async t=>{
  const result={content:{sha:'b'.repeat(40)}}
  const {call,writes}=setup(t,{access_token:'mock'},owner,repo,file,owner,repo,owner,repo,result,owner,repo,result)
  const {ticket}=await (await call(auth)).json()
  const save=retailers=>call({action:'save',ticket,sha:file.sha,state:{...state,retailers}})
  assert.equal((await save([{name:'Invalid',url:'http://localhost'}])).status,400)
  const list=[{name:'Store',url:'https://store.example.org/'}]
  assert.equal((await save(list)).status,200)
  assert.equal((await save([])).status,200)
  assert.deepEqual(writes.map(w=>JSON.parse(Buffer.from(w.content,'base64')).retailers),[list,[]])
})
for(const key of ['about','assetSources','aiDisclaimer'])test(key+' accepts text alongside the catalog and rejects invalid data',async t=>{
  const {call,writes}=setup(t,{access_token:'mock'},owner,repo,file,owner,repo,owner,repo,owner,repo,{content:{sha:'b'.repeat(40)}})
  const {ticket}=await (await call(auth)).json()
  const save=text=>call({action:'save',ticket,sha:file.sha,state:{...state,[key]:text}})
  assert.equal((await save({text:'bad'})).status,400)
  assert.equal((await save('a'.repeat(20001))).status,400)
  assert.equal(writes.length,0)
  const text='🎮 Tinythumbs\n\n<plain text> & "quotes"'
  assert.equal((await save(text)).status,200)
  assert.deepEqual(JSON.parse(Buffer.from(writes[0].content,'base64')),{...state,[key]:text})
})
