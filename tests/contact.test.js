import test from 'node:test'
import assert from 'node:assert/strict'
import {submitContact,screenshotError,contactFailure} from '../assets/contact.js'
import {contactHandler} from '../supabase/functions/contact/handler.js'

const payload={topic:'Bug report',subject:'Saved & Compare?',email:'visitor@example.com',message:'First line\nSecond line',ref:crypto.randomUUID()}
const origin='https://tinythumbs.blog'
function bridge(send,modify=()=>{}){
  const handler=contactHandler('mock',send)
  return async(url,init)=>{
    assert.equal(url,'https://oarsrcmxwwdxeawkiidq.supabase.co/functions/v1/contact')
    assert.equal(init.headers.Authorization,undefined)
    modify(init.body)
    const req=new Request(url,init)
    req.headers.set('origin',origin)
    req.headers.set('content-length',String((await req.clone().arrayBuffer()).byteLength))
    return handler(req)
  }
}
const never=()=>assert.fail('unexpected email')
test('screenshots round-trip as real multipart files with fixed routing and generic names',async()=>{
  const images=[['png','\x89PNG\r\n\x1a\n'],['jpeg','\xff\xd8\xff'],['webp','RIFF1234WEBP']]
  const screenshots=images.map(([type,magic])=>new File([Buffer.from(magic+'x'.repeat(26000),'latin1')],'private.'+type,{type:'image/'+type}))
  const id=await submitContact({...payload,screenshots},bridge(async(url,init)=>{
    assert.equal(url,'https://api.resend.com/emails')
    assert.equal(init.headers.Authorization,'Bearer mock')
    assert.equal(init.headers['Idempotency-Key'],'contact/'+payload.ref)
    const mail=JSON.parse(init.body)
    assert.deepEqual(mail.to,['reg@sirtinythumbs.com'])
    assert.equal(mail.from,'Tinythumbs <contact@tinythumbs.blog>')
    assert.equal(mail.reply_to,payload.email)
    assert.equal(mail.text.replaceAll('\r\n','\n'),payload.message)
    assert.equal(mail.attachments.length,3)
    for(const [i,file] of mail.attachments.entries()){
      assert.equal(file.filename,'screenshot-'+(i+1)+'.'+['png','jpg','webp'][i])
      assert.equal(file.content,Buffer.from(await screenshots[i].arrayBuffer()).toString('base64'))
    }
    return Response.json({id:'mock-id'})
  },body=>body.set('to','someone@example.org')))
  assert.equal(id,'mock-id')
})
test('text without reply address or attachments',async()=>{
  assert.equal(await submitContact({...payload,topic:'General message',email:''},bridge(async(_,init)=>{
    const mail=JSON.parse(init.body)
    assert.equal(mail.reply_to,undefined)
    assert.equal(mail.attachments,undefined)
    return Response.json({id:'ref'})
  })),'ref')
})
test('reject invalid files, injected fields and spam at the edge',async()=>{
  for(const change of [f=>f.set('email','a@b.co,c@d.co'),f=>f.set('subject','a\nBcc: c'),f=>f.set('website','bot'),f=>f.set('topic','unknown'),f=>f.set('screenshot',new Blob(['bad'],{type:'image/jpeg'}),'x.jpg')]){
    await assert.rejects(submitContact(payload,bridge(never,change)),/HTTP 4/)
  }
  const handler=contactHandler('mock',never)
  assert.equal((await handler(new Request('https://example.org'))).status,403)
  assert.equal((await handler(new Request('https://example.org',{method:'OPTIONS',headers:{origin}}))).status,204)
})
test('screenshots limited to bug reports, supported types, count and total size',async()=>{
  const png={type:'image/png',size:5000000}
  assert.equal(screenshotError([png,png]),'')
  for(const screenshots of [[png,png,png],Array(6).fill({...png,size:1}),[{...png,size:0}],[{...png,type:'image/svg+xml'}]]){
    assert.equal(await submitContact({...payload,screenshots},never),false)
  }
  assert.equal(await submitContact({...payload,topic:'General message',screenshots:[png]},never),false)
})
test('reject blank, injected and spam messages before sending',async()=>{
  for(const change of [{subject:' '},{message:' '},{website:'bot'},{topic:'unknown'},{email:'bad\nBcc: another'}]){
    assert.equal(await submitContact({...payload,...change},never),false)
  }
})
test('safe failures and a stable reference on manual retry',async()=>{
  const refs=[]
  const send=bridge(async(_,init)=>{
    refs.push(init.headers['Idempotency-Key'])
    if(refs.length===1)throw new Error('private')
    return Response.json({id:'success'})
  })
  await assert.rejects(submitContact(payload,send),/HTTP 504/)
  assert.equal(await submitContact(payload,send),'success')
  assert.deepEqual(refs,['contact/'+payload.ref,'contact/'+payload.ref])
  for(const [status,expected] of [[413,/smaller/],[429,/wait/],[502,/HTTP 502/],[200,/unexpected/]]){
    await assert.rejects(submitContact(payload,async()=>new Response('private',{status})),error=>{
      assert.match(contactFailure(error),expected)
      assert.doesNotMatch(contactFailure(error),/private/)
      return true
    })
  }
})
