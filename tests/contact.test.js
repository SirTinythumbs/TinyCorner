import test from 'node:test'
import assert from 'node:assert/strict'
import {submitContact} from '../assets/contact.js'

const payload={topic:'Bug report',subject:'Saved & Compare?',email:'visitor@example.com',message:'First line\nSecond line'}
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
