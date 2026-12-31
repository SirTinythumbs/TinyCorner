import test from 'node:test'
import assert from 'node:assert/strict'
import {gachaTotal} from '../assets/gacha-count.js'

test('reading the shared capsule count does not submit a draw',async()=>{
  const total=await gachaTotal(undefined,async(url,options)=>{
    assert.equal(new URL(url).searchParams.get('select'),'total')
    assert.equal(options.body,undefined)
    assert.equal(options.method,undefined)
    assert.equal(options.cache,'no-store')
    return Response.json([{total:0}])
  })
  assert.equal(total,0)
})

test('a lost response retries the same draw and sends no fortune or local count',async()=>{
  const id=crypto.randomUUID(),requests=[]
  const total=await gachaTotal(id,async(url,options)=>{
    requests.push(JSON.parse(options.body))
    assert.equal(options.method,'PATCH')
    if(requests.length===1)throw Error('Lost response')
    return Response.json([{total:29}])
  })
  assert.equal(total,29)
  assert.deepEqual(requests,[{draw_id:id},{draw_id:id}])
})

test('a failed or malformed counter read never looks like a zero',async()=>{
  for(const reply of [[],[{total:-1}],[{total:3.5}],[{total:null}]]){
    await assert.rejects(gachaTotal(undefined,async()=>Response.json(reply)))
  }
  await assert.rejects(gachaTotal(undefined,async()=>new Response(null,{status:503})))
})
