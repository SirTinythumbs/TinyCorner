const service='https://oarsrcmxwwdxeawkiidq.supabase.co/functions/v1/tinycorner'
const site='https://admin.tinythumbs.blog/'
function requireAdmin(){
  if(location.origin!==new URL(site).origin||window.top!==window.self)
    throw Error('Open the admin site directly to sign in.')
}
const key='tinycorner.session', flowKey='tinycorner.oauth'
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
async function request(action,body={}){
  const response=await fetch(service,{
    method:'POST',cache:'no-store',redirect:'error',credentials:'omit',
    signal:AbortSignal.timeout(35000),referrerPolicy:'no-referrer',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})
  }).catch(()=>{throw Error('Cannot reach the sign-in service. Check your connection and try again.')})
  const data=await response.json()
  if(response.status===401||response.status===403)sessionStorage.removeItem(key)
  if(!response.ok)throw Error(data.error||'Please sign in again.')
  return data
}
export async function startLogin(register=false){
  requireAdmin()
  const {clientId,slug}=await request('client')
  const state=random(),verifier=random()
  if(register&&slug)return install(slug)
  if(!register&&!clientId)throw Error('The owner must finish registering the GitHub App.')
  sessionStorage.setItem(flowKey,JSON.stringify({state,verifier,register,hash:location.hash,created:Date.now()}))
  if(register){
    const form=document.createElement('form'),input=document.createElement('input')
    form.id='github-registration'
    form.method='POST'
    form.action='https://github.com/settings/apps/new?state='+state
    input.type='hidden';input.name='manifest'
    input.value=JSON.stringify({name:'TinyCorner by SirTinythumbs',url:site,redirect_url:site,
      callback_urls:[site],public:false,hook_attributes:{url:service,active:false},
      default_permissions:{contents:'write'},default_events:[]})
    const submit=document.createElement('button')
    submit.className='btn primary'
    submit.textContent='Continue to GitHub'
    form.append(input,submit)
    const main=document.querySelector('#main')
    main.innerHTML='<div class="wrap section"><h2>Register TinyCorner</h2><p>Register a private GitHub App for SirTinythumbs with repository contents access. Select only TinyCorner when installing it.</p></div>'
    main.firstChild.append(form)
    return
  }
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))
  const challenge=btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
  location.assign('https://github.com/login/oauth/authorize?'+new URLSearchParams({
    client_id:clientId,redirect_uri:site,state,code_challenge:challenge,code_challenge_method:'S256'
  }))
}
function install(slug){
  location.replace('https://github.com/apps/'+encodeURIComponent(slug)+'/installations/new')
}
export async function connect(){
  requireAdmin()
  const params=new URLSearchParams(location.search)
  let result,ticket=sessionStorage.getItem(key)
  if(params.has('code')||params.has('error')){
    const flow=JSON.parse(sessionStorage.getItem(flowKey)||'null')
    sessionStorage.removeItem(flowKey)
    history.replaceState(null,'',location.pathname+(flow?.hash||''))
    if(!flow||flow.state!==params.get('state')||Date.now()-flow.created>600000)
      throw Error('Sign-in could not be verified. Start again from TinyCorner.')
    if(params.has('error'))throw Error('GitHub sign-in was cancelled.')
    const code=params.get('code')
    if(flow.register){
      const data=await request('register',{code})
      return install(data.slug)
    }
    result=await request('login',{code,verifier:flow.verifier})
    ticket=result.ticket
    sessionStorage.setItem(key,ticket)
  }else if(params.has('login')||params.has('register')){
    history.replaceState(null,'',location.pathname)
    return startLogin(params.has('register'))
  }else if(ticket){
    result=await request('resume',{ticket})
  }else return
  let sha=result.sha
  return {state:result.state,async publish(state){
    const saved=await request('save',{ticket,state,sha})
    sha=saved.sha
  },async logout(){
    sessionStorage.removeItem(key)
    await request('logout',{ticket})
  }}
}
