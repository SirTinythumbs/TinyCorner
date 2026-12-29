export const recipient='reg@sirtinythumbs.com'

const topics={
  'Bug report':'What happened? Include the page, steps to reproduce it, and what you expected.',
  'Catalog correction':'Which handheld or listing needs a change? A link to the correct information helps.',
  'Feature request':'What would you like to do on Tinythumbs?',
  'General message':'What’s on your mind?'
}

const formats=new Map([['image/png','png'],['image/jpeg','jpg'],['image/webp','webp']])
export function screenshotError(files){
  if(files.length>5)return 'Attach up to 5 screenshots.'
  if(files.some(f=>!formats.has(f.type)||!f.size))return 'Choose a non-empty PNG, JPEG, or WebP image.'
  if(files.reduce((sum,f)=>sum+f.size,0)>10000000)return 'Keep all screenshots together under 10 MB.'
  return ''
}

export async function submitContact({topic,subject,email,message,website,screenshots=[],ref=crypto.randomUUID()},send=fetch){
  if(website||!Object.hasOwn(topics,topic)||!subject.trim()||!message.trim()||
    subject.length>120||message.length>5000||email.length>254||/[\r\n]/.test(email+subject))return false
  if(screenshots.length&&(topic!=='Bug report'||screenshotError(screenshots)))return false
  const body=new FormData()
  for(const [k,v] of Object.entries({topic,subject:subject.trim(),message:message.trim(),email:email.trim(),ref}))body.set(k,v)
  screenshots.forEach((file,i)=>body.append('screenshot',file,'screenshot-'+(i+1)+'.'+formats.get(file.type)))
  const response=await send('https://oarsrcmxwwdxeawkiidq.supabase.co/functions/v1/contact',{
    method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(60000),body,
    headers:{apikey:'sb_publishable_7k9jLOs48Ol6BY0Tf0kxVw_Mjshtm5B'}
  })
  if(!response.ok)throw new Error('HTTP '+response.status)
  const result=await response.json().catch(()=>null)
  if(!result?.id||typeof result.id!=='string')throw new Error('unexpected')
  return result.id
}

export function contactFailure(error){
  const code=error.message
  const reason=code==='HTTP 413'?'Try smaller images.':
    code==='HTTP 415'?'Choose valid PNG, JPEG or WebP screenshots.':
    code==='HTTP 429'?'Please wait before trying again.':
    code==='HTTP 400'?'Check your contact details and attachments.':
    /^HTTP [0-9]{3}$/.test(code)?'The contact service returned '+code+'.':
    code==='unexpected'?'The contact service returned an unexpected response.':
    error.name==='TimeoutError'?'The contact service took too long to respond.':
    error.name==='TypeError'?'The browser could not reach the contact service.':
    'Submission could not be confirmed.'
  return reason+' Your draft is still here. You can also email the address above directly.'
}

export function contactPage(pane,{hero,icon}){
  pane.innerHTML=`<div class="contact-page">
    ${hero('Contact Me','Report a bug, suggest a correction, or just say hello.')}
    <form class="contact-form">
      <div class="contact-to"><strong>To</strong><a class="text" href="mailto:${recipient}">${recipient}</a></div>
      <div class="contact-fields">
        <label>Topic<select name="topic">${Object.keys(topics).map(t=>`<option>${t}</option>`).join('')}</select></label>
        <label>Subject<input name="subject" maxlength="120" required></label>
      </div>
      <label>Reply email <span>(optional)</span><input type="email" autocomplete="email" name="email" maxlength="254"></label>
      <input name="website" hidden tabindex="-1" autocomplete="off" aria-hidden="true">
      <label>Message<textarea name="message" maxlength="5000" rows="6" required aria-describedby="contact-hint"></textarea></label>
      <p id="contact-hint"></p>
      <section class="screenshots" aria-label="Screenshots" hidden>
        <div class="shot-tools">
          <button type="button" class="btn" data-attach>${icon('Plus',16)}Add screenshots</button>
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden aria-label="Choose screenshots">
          <span role="status" class="shot-count"></span>
        </div>
        <p>Optional · Choose or paste up to 5 PNG, JPEG or WebP images (10 MB total). Hide private details first.</p>
        <div class="shot-list"></div>
        <p class="shot-error" role="alert"></p>
      </section>
      <div class="contact-actions">
        <button type="submit" class="btn primary">${icon('Mail')}Send message</button>
        <output role="status" aria-live="polite"></output>
      </div>
      <p>Supabase and <a class="text" href="https://resend.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Resend</a> process your message, reply address and screenshots for email delivery. Please leave out passwords and other sensitive details.</p>
    </form>
  </div>`
  const form=pane.querySelector('form')
  const {topic,subject,message}=form.elements
  const status=form.querySelector('output'),button=form.querySelector('[type=submit]')
  const shots=form.querySelector('.screenshots'),picker=shots.querySelector('input')
  const list=shots.querySelector('.shot-list'),error=shots.querySelector('.shot-error')
  const files=[]
  let generation=0,ref
  function count(){
    ref=undefined
    const bytes=files.reduce((sum,f)=>sum+f.size,0)
    shots.querySelector('.shot-count').textContent=files.length?
      files.length+' of 5 · '+(bytes/1000000).toFixed(2)+' MB':''
  }
  function clearShots(){
    generation++
    files.length=0
    list.replaceChildren()
    error.textContent=picker.value=''
    count()
  }
  async function addShots(batch){
    if(!batch.length||shots.hidden||button.disabled)return
    error.textContent=screenshotError([...files,...batch])
    if(error.textContent)return
    const version=generation
    button.disabled=true
    try{
      const previews=await Promise.all(batch.map(async file=>{
        const img=new Image()
        img.alt='Preview of '+file.name
        const reader=new FileReader()
        img.src=await new Promise((resolve,reject)=>{
          reader.onload=()=>resolve(reader.result)
          reader.onerror=reject
          reader.readAsDataURL(file)
        })
        await img.decode()
        return img
      }))
      if(version!==generation)return
      batch.forEach((file,i)=>{
        const tile=document.createElement('div'),remove=document.createElement('button')
        remove.type='button'
        remove.className='square'
        remove.setAttribute('aria-label','Remove '+file.name)
        remove.innerHTML=icon('Close',16)
        remove.onclick=()=>{
          files.splice([...list.children].indexOf(tile),1)
          tile.remove()
          error.textContent=''
          count()
          shots.querySelector('[data-attach]').focus({preventScroll:true})
        }
        files.push(file)
        tile.append(previews[i],remove)
        list.append(tile)
      })
      count()
    }catch{
      if(version===generation)error.textContent='Could not read the selected images. Try another screenshot.'
    }finally{button.disabled=false}
  }
  shots.querySelector('[data-attach]').onclick=()=>picker.click()
  picker.onchange=()=>{
    const batch=Array.from(picker.files)
    picker.value=''
    addShots(batch)
  }
  pane.addEventListener('paste',e=>{
    if(shots.hidden||!e.clipboardData?.files.length)return
    e.preventDefault()
    addShots(Array.from(e.clipboardData.files))
  })
  function update(){
    ref=undefined
    shots.hidden=topic.value!=='Bug report'
    if(shots.hidden&&files.length)clearShots()
    pane.querySelector('#contact-hint').textContent=topics[topic.value]
    status.textContent=''
    for(const field of [subject,message]){
      field.setCustomValidity(field.value&&!field.value.trim()?'Please enter some text.':'')
    }
  }
  form.oninput=update
  topic.onchange=()=>{clearShots();update()}
  update()
  form.onsubmit=async e=>{
    e.preventDefault()
    e.stopPropagation()
    if(button.disabled)return
    const payload=Object.fromEntries(new FormData(form))
    payload.screenshots=files.slice()
    payload.ref=ref??=crypto.randomUUID()
    const fields=Array.from(form.elements).filter(el=>el.tagName!=='OUTPUT')
    for(const control of fields)control.disabled=true
    status.textContent='Sending…'
    const slow=setTimeout(()=>{status.textContent='Still waiting for the contact service. Please keep this window open.'},12000)
    try{
      const id=await submitContact(payload)
      if(!id)throw Error()
      form.reset()
      clearShots()
      update()
      status.textContent='Thanks! Your message was queued for delivery. Reference '+id
    }catch(error){
      status.textContent=contactFailure(error)
    }finally{
      clearTimeout(slow)
      for(const control of fields)control.disabled=false
    }
  }
  // Background inventory refreshes must leave the visitor’s draft intact.
  return {render(){},refresh(){}}
}
