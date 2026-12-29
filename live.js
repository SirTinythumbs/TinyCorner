// Public read key only. Row-level security restricts this table to a recent
// copy of the same public data published to GitHub. Only the server can write.
const table='https://oarsrcmxwwdxeawkiidq.supabase.co/rest/v1/catalog_live'
export const apikey='sb_publishable_7k9jLOs48Ol6BY0Tf0kxVw_Mjshtm5B'

export async function readLive(revision){
  const url=new URL(table)
  url.searchParams.set('select','revision,catalog,feeds,published_at')
  if(revision)url.searchParams.set('revision','neq.'+revision)
  const r=await fetch(url,{headers:{apikey},credentials:'omit',cache:'no-store',
    referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(5000)})
  if(!r.ok)throw Error('Live publication unavailable')
  const [row]=await r.json()
  return row
}

export function preferredFeed(source,snapshot,original,live){
  const address=source.feed||source.url
  const id=source.id
  const preview=live?.[id]
  const matches=(snapshot.addresses?.[id]??original?.feed)===address
  const checked=matches&&snapshot.checks?.[id]
  if(preview?.address===address&&preview.items?.length&&(!checked||preview.checked>checked))
    return {feed:address,items:preview.items,checked:preview.checked}
  if(checked&&snapshot.news?.[id])return {feed:address,items:snapshot.news[id],checked}
}

// A reading view can update in place. Editors and confirmation prompts must
// retain the exact values the user is working with.
export function catalogView(view,deviceId,byId,comparison){
  if(view==='detail')return byId[deviceId]?'detail':'dismiss'
  if(view==='comparison')return comparison.length>=2?'comparison':'dismiss'
  return 'defer'
}

// Keep personal bookmarks intact if a device is later restored.
export function visibleBookmarks(saved,byId){
  let count=0
  for(const id of saved)if(Object.hasOwn(byId,id))count++
  return count
}
