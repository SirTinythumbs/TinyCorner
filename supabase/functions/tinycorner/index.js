// Supabase OAuth broker. GitHub secrets never enter the public Pages application.
import {cacheCatalog} from './cache.js'
import {retailerList} from '../../../lib.js'
const site='https://admin.tinythumbs.blog/'
const origin=new URL(site).origin
const repo='/repos/SirTinythumbs/TinyCorner', file=repo+'/contents/data/overrides.json'
const owner=20562923, repository=1515779035
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'}
const reply=(data,status=200)=>Response.json(data,{headers,status})
function fail(status,error){throw reply({error},status)}
async function vault(op,ticket='',payload=null){
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default
  const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/tinycorner_oauth',{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json',apikey:key,
      ...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{})},body:JSON.stringify({op,ticket,payload})})
  if(!r.ok)fail(503,'The sign-in service could not access Vault.')
  const result=await r.text()
  return result?JSON.parse(result):null
}
async function github(path,token,body){
  const r=await fetch('https://api.github.com'+path,{
    method:body?'PUT':token?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{'User-Agent':'TinyCorner-editor',Accept:'application/vnd.github+json',
      ...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined})
  if(r.status===401)fail(401,'GitHub session expired. Sign in again.')
  if(r.status===409||r.status===422)fail(409,'The shared file changed. Reload before saving again.')
  if(!r.ok)fail(403,'GitHub refused access. Check that the app is installed on TinyCorner with Contents write permission.')
  return r.json()
}
async function authorize(token){
  const user=await github('/user',token)
  if(user.id!==owner)fail(403,'Only SirTinythumbs can edit this catalog.')
  const target=await github(repo,token)
  if(target.id!==repository||target.owner?.id!==owner||!target.permissions?.push)
    fail(403,'The owner needs write access to TinyCorner.')
}
async function readCatalog(token){
  const data=await github(file+'?ref=main',token)
  return {sha:data.sha,state:JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data.content),c=>c.charCodeAt(0))))}
}
function encode(state){
  if(state?.retailers!==undefined){
    try{state.retailers=retailerList(state.retailers)}catch(e){fail(400,e.message)}
  }
  if(!state||!['edits','removed','sources','reviews'].every(k=>Array.isArray(state[k])))fail(400,'Invalid catalog.')
  for(const key of ['about','assetSources','aiDisclaimer']){
    if(key in state&&(typeof state[key]!=='string'||state[key].length>20000))fail(400,'Invalid Info text. Use up to 20,000 characters per section.')
  }
  const bytes=new TextEncoder().encode(JSON.stringify(state,null,2)+'\n')
  if(bytes.length>950000)fail(413,'The shared file is too large.')
  let raw=''
  for(const b of bytes)raw+=String.fromCharCode(b)
  return btoa(raw)
}
export async function handle(req,store=vault){
  try{
    if(req.headers.get('Origin')!==origin)fail(403,'Use the TinyCorner website.')
    if(req.method==='OPTIONS')return new Response(null,{headers,status:204})
    if(req.method!=='POST'||req.headers.get('Content-Type')!=='application/json')fail(400,'Expected a JSON request.')
    if(Number(req.headers.get('content-length'))>1100000)fail(413,'File too large.')
    const {action,code,verifier,ticket,state,sha}=await req.json()
    if(['client','register','login'].includes(action)){
      const config=JSON.parse((await store('config'))||'null')
      if(action==='client')return reply({clientId:config?.client_id||null,slug:config?.slug})
      if(typeof code!=='string'||!/^[a-zA-Z0-9_-]{8,200}$/.test(code))fail(400,'Invalid GitHub code.')
      if(action==='register'){
        if(config)fail(409,'The GitHub app is already configured.')
        const app=await github('/app-manifests/'+code+'/conversions')
        if(app.owner?.id!==owner||app.external_url!==site||app.permissions?.contents!=='write'||
          Object.keys(app.permissions).some(k=>!['contents','metadata'].includes(k))||
          !app.client_id||!app.client_secret||!app.slug)fail(403,'GitHub App owner, permissions or website did not match TinyCorner.')
        const {client_id,client_secret,slug}=app
        await store('register','',JSON.stringify({client_id,client_secret,slug}))
        return reply({slug})
      }
      if(!config)fail(503,'The GitHub App needs to be registered first.')
      if(typeof verifier!=='string'||!/^[0-9a-f]{64}$/.test(verifier))fail(400,'Missing sign-in verifier.')
      const response=await fetch('https://github.com/login/oauth/access_token',{
        method:'POST',redirect:'error',headers:{Accept:'application/json','User-Agent':'TinyCorner-editor'},
        body:new URLSearchParams({client_id:config.client_id,client_secret:config.client_secret,
          code,code_verifier:verifier,redirect_uri:site})})
      const {access_token}=await response.json()
      if(!response.ok||!access_token)fail(401,'GitHub did not complete sign-in. Try again.')
      await authorize(access_token)
      const catalog=await readCatalog(access_token)
      const id=(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','')
      await store('start',id,access_token)
      return reply({...catalog,ticket:id})
    }
    if(typeof ticket!=='string'||!/^[0-9a-f]{64}$/.test(ticket))fail(401,'Sign in with GitHub.')
    if(action==='logout'){await store('end',ticket);return reply({ok:true})}
    const token=await store('read',ticket)
    if(!token)fail(401,'Session expired. Sign in again.')
    await authorize(token)
    if(action==='resume')return reply(await readCatalog(token))
    if(action!=='save'||typeof sha!=='string'||!/^[a-f0-9]{40}$/.test(sha))fail(400,'Invalid request.')
    const result=await github(file,token,{content:encode(state),sha,branch:'main',message:'Update TinyCorner catalog and sources'})
    // The GitHub commit is authoritative. A slow or unavailable feed must
    // never turn an accepted edit into a failed save.
    if(typeof EdgeRuntime!=='undefined'){
      EdgeRuntime.waitUntil(cacheCatalog(state,result.content.sha).catch(()=>console.warn('Live cache unavailable, using GitHub fallback')))
    }
    return reply({sha:result.content.sha})
  }catch(e){
    if(e instanceof Response)return e
    return reply({error:'Could not complete the GitHub request. Check the connection and try again.'},502)
  }
}
if(typeof Deno!=='undefined')Deno.serve(req=>handle(req))
