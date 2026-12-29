export const recipient='reg@sirtinythumbs.com'

const topics={
  'Bug report':'What happened? Include the page, steps to reproduce it, and what you expected.',
  'Catalog correction':'Which handheld or listing needs a change? A link to the correct information helps.',
  'Feature request':'What would you like to do on Tinythumbs?',
  'General message':'What’s on your mind?'
}

export async function submitContact({topic,subject,email,message,website},send=fetch){
  if(website||!Object.hasOwn(topics,topic)||!subject.trim()||!message.trim()||
    subject.length>120||message.length>5000||email.length>254||/[\r\n]/.test(email+subject))return false
  const response=await send('https://formsubmit.co/ajax/'+recipient,{
    method:'POST',credentials:'omit',signal:AbortSignal.timeout(120000),
    headers:{Accept:'application/json'},
    body:new URLSearchParams({
      _subject:'[Tinythumbs · '+topic+'] '+subject.trim(),
      topic,subject:subject.trim(),message:message.trim(),...(email.trim()?{email:email.trim()}:{}),
      _honey:'',_template:'table'
    })
  })
  if(!response.ok)return false
  const result=await response.json()
  if(/needs activation/i.test(result.message))throw new Error('activation')
  return result.success===true||result.success==='true'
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
      <div class="contact-actions">
        <button type="submit" class="btn primary">${icon('Mail')}Send message</button>
        <output role="status" aria-live="polite"></output>
      </div>
      <p><a class="text" href="https://formsubmit.co/help" target="_blank" rel="noopener noreferrer">FormSubmit</a> delivers messages and keeps a copy for 30 days. Please leave out passwords and other sensitive details.</p>
    </form>
  </div>`
  const form=pane.querySelector('form')
  const {topic,subject,message}=form.elements
  const status=form.querySelector('output'),button=form.querySelector('button')
  function update(){
    pane.querySelector('#contact-hint').textContent=topics[topic.value]
    status.textContent=''
    for(const field of [subject,message]){
      field.setCustomValidity(field.value&&!field.value.trim()?'Please enter some text.':'')
    }
  }
  form.oninput=update
  topic.onchange=update
  update()
  form.onsubmit=async e=>{
    e.preventDefault()
    e.stopPropagation()
    if(button.disabled)return
    const payload=Object.fromEntries(new FormData(form))
    const fields=Array.from(form.elements).filter(el=>el.tagName!=='OUTPUT')
    for(const control of fields)control.disabled=true
    status.textContent='Sending…'
    const slow=setTimeout(()=>{status.textContent='Still waiting for FormSubmit. Please keep this window open.'},12000)
    try{
      if(!await submitContact(payload))throw Error()
      form.reset()
      update()
      status.textContent='Thanks! FormSubmit accepted your message.'
    }catch(error){
      status.textContent=error.message==='activation'?
        'Email forwarding is awaiting activation. Please use the email address above for now.':
        'Delivery could not be confirmed. Your draft is still here. Try again or email the address above.'
    }finally{
      clearTimeout(slow)
      for(const control of fields)control.disabled=false
    }
  }
  // Background inventory refreshes must leave the visitor’s draft intact.
  return {render(){},refresh(){}}
}
