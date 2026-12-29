import test from 'node:test'
import assert from 'node:assert/strict'
import {submitContact,screenshotError} from '../assets/contact.js'

const payload={topic:'Bug report',subject:'Saved & Compare?',email:'visitor@example.com',message:'First line\nSecond line'}
test('screenshots are separate multipart attachments with private filenames removed',async()=>{
  const screenshots=['png','jpeg','webp'].map(type=>new File([type],'private-name.'+type,{type:'image/'+type}))
  assert.equal(await submitContact({...payload,screenshots},async(url,init)=>{
    const request=new Request(url,init)
    assert.match(request.headers.get('Content-Type'),/^multipart\/form-data; boundary=/)
    const parts=await request.formData()
    assert.equal(parts.get('message').replaceAll('\r\n','\n'),payload.message)
    assert.equal(parts.get('email'),payload.email)
    for(const [i,key] of ['attachment','attachment2','attachment3'].entries()){
      const file=parts.get(key)
      assert.equal(file.name,'screenshot-'+(i+1)+'.'+['png','jpg','webp'][i])
      assert.equal(file.type,screenshots[i].type)
      assert.equal(await file.text(),await screenshots[i].text())
    }
    return Response.json({success:true})
  }),true)
})
test('screenshots are optional, limited to bug reports, and checked against combined limits',async()=>{
  const png={type:'image/png',size:5000000}
  assert.equal(screenshotError([png,png]),'')
  for(const screenshots of [[png,png,png],Array(6).fill({...png,size:1}),[{...png,size:0}],[{...png,type:'image/svg+xml'}]]){
    assert.equal(await submitContact({...payload,screenshots},()=>assert.fail('unexpected upload')),false)
  }
  assert.equal(await submitContact({...payload,topic:'General message',screenshots:[png]},()=>assert.fail('unexpected upload')),false)
})
test('contact sends only allowed fields to the fixed recipient',async()=>{
  const accepted=await submitContact({...payload,to:'someone@example.com',_cc:'bad@example.com'},async(url,init)=>{
    assert.equal(url,'https://formsubmit.co/ajax/reg@sirtinythumbs.com')
    assert.equal(init.method,'POST')
    assert.ok(init.body instanceof URLSearchParams)
    assert.deepEqual(Object.fromEntries(init.body),{...payload,_subject:'[Tinythumbs · Bug report] Saved & Compare?',_honey:'',_template:'table'})
    return Response.json({success:'true'})
  })
  assert.equal(accepted,true)
})
test('reject blank, injected and spam messages before sending',async()=>{
  for(const change of [{subject:' '},{message:' '},{website:'bot'},{topic:'unknown'},{email:'bad\nBcc: another'}]){
    assert.equal(await submitContact({...payload,...change},()=>assert.fail('unexpected request')),false)
  }
})
test('support general messages without a reply address and avoid false success',async()=>{
  const input={...payload,topic:'General message',email:''}
  assert.equal(await submitContact(input,async(_,init)=>{
    assert.equal(init.body.has('email'),false)
    return Response.json({success:'false'})
  }),false)
  assert.equal(await submitContact(input,async()=>new Response('',{status:503})),false)
  await assert.rejects(submitContact(input,async()=>Response.json({success:'false',message:'This form needs Activation.'})),/activation/)
})
