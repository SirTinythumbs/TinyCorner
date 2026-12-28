import test from 'node:test'
import assert from 'node:assert/strict'
import {connect} from '../publisher.js'

const user={id:20562923}
const repo={id:1515779035,owner:user,permissions:{push:true}}
const initial={edits:[],removed:[]}
const file={sha:'one',content:btoa(JSON.stringify(initial))}
function stub(t,...queue){
  const writes=[]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(new URL(url).origin,'https://api.github.com')
    assert.equal(options.headers.Authorization,'Bearer mock')
    assert.equal(options.redirect,'error')
    if(options.method==='PUT'){
      assert.equal(url,'https://api.github.com/repos/SirTinythumbs/TinyCorner/contents/data/overrides.json')
      writes.push(JSON.parse(options.body))
    }
    const r=queue.shift()
    assert.ok(r)
    return r instanceof Response?r:Response.json(r)
  })
  return writes
}
test('visitors and non-owner GitHub users cannot log in',async t=>{
  const writes=stub(t,new Response(null,{status:401}),{id:123},user,{...repo,permissions:{push:false}})
  await assert.rejects(connect('mock'),/sign-in/)
  await assert.rejects(connect('mock'),/owner/)
  await assert.rejects(connect('mock'),/write access/)
  assert.equal(writes.length,0)
})
test('saves target one data file, preserve Unicode and use the last accepted SHA',async t=>{
  const writes=stub(t,user,repo,file,user,{content:{sha:'two'}},user,new Response(null,{status:409}),user,{content:{sha:'three'}})
  const session=await connect('mock')
  assert.deepEqual(session.state,initial)
  const data={...initial,sources:[{name:'🎮 日本'}]}
  await session.publish(data,'Sources')
  await assert.rejects(session.publish(data,'Concurrent change'),/changed/)
  await session.publish(data,'Update')
  assert.deepEqual(writes.map(w=>w.sha),['one','two','two'])
  assert.equal(writes[0].branch,'main')
  assert.deepEqual(JSON.parse(Buffer.from(writes[0].content,'base64')),data)
})
test('a revoked or changed identity cannot save',async t=>{
  const writes=stub(t,user,repo,file,{id:1})
  const session=await connect('mock')
  await assert.rejects(session.publish(initial,'change'),/owner/)
  assert.equal(writes.length,0)
})
