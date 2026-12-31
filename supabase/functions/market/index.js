import {homeModels} from '../../../assets/home-consoles.js'
import {marketClient} from './providers.js'
import {combine,deviceKey} from '../../../lib.js'

const market=marketClient(name=>Deno.env.get(name))
let catalog,validUntil=0
async function read(url){
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(4500)})
  if(!r.ok)throw Error('Catalog unavailable')
  return r.json()
}
async function devices(){
  if(!catalog||validUntil<Date.now()){
    const [base,shared,latest,accessories]=await Promise.all([
      read('https://tinythumbs.blog/data/devices.json'),
      read('https://tinythumbs.blog/data/overrides.json'),
      read('https://raw.githubusercontent.com/SirTinythumbs/TinyCorner/updates/latest.json').catch(()=>({})),
      read('https://tinythumbs.blog/data/accessories.json').catch(()=>({products:[]}))
    ])
    catalog=[...combine(base,latest.extra||[],shared.edits,shared.removed),...homeModels(shared),...accessories.products]
    validUntil=Date.now()+300000
  }
  return catalog
}
async function post(path,body){
  const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/'+path,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),
    headers:{apikey:key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates',
      ...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(body)})
  if(!r.ok)throw Error('Cache unavailable')
  if(path.startsWith('rpc/'))return r.json()
}
export async function handle(req){
  const origin=req.headers.get('Origin')
  if(req.method!=='GET'||!['https://tinythumbs.blog','https://admin.tinythumbs.blog'].includes(origin))
    return new Response(null,{status:403})
  const reply=data=>Response.json(data,{headers:{'Access-Control-Allow-Origin':origin,Vary:'Origin','Cache-Control':'no-store'}})
  const params=new URL(req.url).searchParams,source=params.get('source')
  if(!market.configured(source))return reply({status:'unconfigured'})
  try{
    // Never send arbitrary user-supplied search terms to paid providers.
    const list=await devices()
    const device=list.find(d=>d.id===params.get('id')&&deviceKey(d)===params.get('model'))
    if(!device)return reply({status:'unknown'})
    const key=source+':'+deviceKey(device)
    const cached=await post('rpc/claim_market_lookup',{entry:key,provider:source})
    if(cached.status!=='fetch')return reply(cached)
    const payload=await market.lookup(source,device,list)
    const ttl=3
    await post('market_cache?on_conflict=key',{key,payload,expires_at:new Date(Date.now()+ttl*3600000).toISOString()})
    return reply(payload)
  }catch{return reply({status:'error'})}
}
if(typeof Deno!=='undefined')Deno.serve(handle)
