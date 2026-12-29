import {defaults,safeUrl,sourceList,youtubeId} from '../../../lib.js'

// Only allow article URLs found in the published feed and on that publisher's
// own domain. No arbitrary destinations, redirects, cookies, or API credentials.
export function articleIndex(news,sources){
  const allowed=new Set()
  for(const source of sources){
    if(!source.active)continue
    const domain=new URL(source.url).hostname.replace(/^www\./,'')
    if(!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)||/\.(?:local|internal|lan|localhost|home|test|arpa)$/i.test(domain))continue
    for(const item of news?.[source.id]||[]){
      const url=safeUrl(item.url)
      if(!url||youtubeId(url))continue
      const host=new URL(url).hostname
      if(host===domain||host.endsWith('.'+domain))allowed.add(url)
    }
  }
  return allowed
}

let catalog,until=0
async function published(){
  if(catalog&&Date.now()<until)return catalog
  async function read(url){
    const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5000)})
    if(!r.ok)throw Error('Feed unavailable')
    return r.json()
  }
  const [shared,latest,seed]=await Promise.all([
    read('https://tinythumbs.blog/data/overrides.json'),
    read('https://raw.githubusercontent.com/SirTinythumbs/TinyCorner/updates/latest.json').catch(()=>({})),
    read('https://tinythumbs.blog/data/news.json')
  ])
  const sources=sourceList(shared.sources??defaults)
  catalog=new Set([...articleIndex(latest.news,sources),...articleIndex(seed,sources)])
  until=Date.now()+300000
  return catalog
}

export async function handle(req,load=published,keys={}){
  const origin=req.headers.get('Origin')
  if(!['https://tinythumbs.blog','https://admin.tinythumbs.blog'].includes(origin))
    return new Response(null,{status:403})
  const cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin'}
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{
    ...cors,'Access-Control-Allow-Methods':'GET','Access-Control-Allow-Headers':'apikey','Access-Control-Max-Age':'600'
  }})
  const reply=(data,status=200)=>Response.json(data,{status,headers:{
    ...cors,'X-Content-Type-Options':'nosniff',
    'Cache-Control':status===200?'private, max-age=600':'no-store'
  }})
  // This key identifies the public app, not an owner. Only published feed
  // entries are eligible, and no credentials are forwarded to the publisher.
  const key=req.headers.get('apikey')
  if(req.method!=='GET'||!key||!Object.values(keys).includes(key))return reply({},403)
  const url=safeUrl(new URL(req.url).searchParams.get('url'))
  try{
    if(!url||!(await load()).has(url))return reply({},404)
    const r=await fetch(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(8000),
      headers:{'User-Agent':'Tinythumbs Reader/1.0 (https://tinythumbs.blog)','Accept':'text/html'}})
    if(!r.ok||!r.headers.get('Content-Type')?.includes('text/html')){
      await r.body?.cancel()
      return reply({},502)
    }
    const decoder=new TextDecoder()
    let html='',size=0
    for await(const part of r.body){
      size+=part.length
      if(size>3000000)return reply({},413)
      html+=decoder.decode(part,{stream:true})
    }
    return reply({html:html+decoder.decode()})
  }catch{return reply({},502)}
}
if(typeof Deno!=='undefined'){
  const keys=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}')
  Deno.serve(req=>handle(req,published,keys))
}
