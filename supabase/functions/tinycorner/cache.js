import {planFeeds,preview} from './feeds.js'
import {retailerList} from '../../../lib.js'

// Never include the editor session, GitHub credentials or request headers in
// the public cache. The catalog is the same document already committed to main.
async function rest(method,query='',body){
  const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/catalog_live'+query,{
    method,redirect:'error',signal:AbortSignal.timeout(3000),
    headers:{apikey:key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal',
      ...(key.startsWith('ey')?{Authorization:'Bearer '+key}:{})},
    body:body?JSON.stringify(body):undefined})
  if(!r.ok)throw Error('Unable to publish cache: '+r.status)
  if(method==='GET')return r.json()
}

export async function cacheCatalog(state,sha,write=rest,read=preview){
  const catalog={edits:state.edits,removed:state.removed,sources:state.sources,reviews:state.reviews}
  if(state.retailers!==undefined)catalog.retailers=retailerList(state.retailers)
  for(const key of ['about','assetSources','aiDisclaimer']){
    if(typeof state[key]==='string')catalog[key]=state[key]
  }
  const [old]=await write('GET','?select=feeds&id=eq.1')
  const {feeds,missing}=planFeeds(catalog,old?.feeds)
  const revision=crypto.randomUUID()
  await write('POST','?on_conflict=id',{id:1,revision,sha,catalog,feeds,published_at:new Date().toISOString()})
  // An older import must not undo a later edit or removal. Each batch replaces
  // its own revision only, even if the same GitHub content is saved again.
  let previous=revision
  for(let start=0;start<missing.length;start+=4){
    const batch=missing.slice(start,start+4)
    await Promise.all(batch.map(async source=>{
      try{feeds[source.id]=await read(source)}
      catch{console.warn('First feed import deferred to the scheduled refresh',source.id)}
    }))
    const next=crypto.randomUUID()
    await write('PATCH','?id=eq.1&revision=eq.'+previous,{revision:next,feeds})
    previous=next
  }
}
