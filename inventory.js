const repo='SirTinythumbs/TinyCorner'
export const snapshotUrl='https://raw.githubusercontent.com/'+repo+'/updates/latest.json'
export function inventoryUrl(sha){
  return /^[a-f0-9]{40}$/.test(sha)?snapshotUrl.replace('/updates/','/'+sha+'/'):snapshotUrl
}

export function newerSnapshot(next,current){
  const before=Date.parse(current.updated),after=Date.parse(next?.updated)
  return Boolean(next?.news&&Number.isFinite(after)&&(!Number.isFinite(before)||after>before))
}

// A rate-limited local preview must not hide a successful scheduled check.
export function inventoryFeeds(published={},local={}){
  const feeds={...published}
  for(const [root,preview] of Object.entries(local)){
    const live=published[root]
    if(live?.checked&&!live.failed&&(preview.failed||Date.parse(live.checked)>Date.parse(preview.checked)))continue
    feeds[root]=preview
  }
  return feeds
}

// The raw branch URL can lag by five minutes, even with cache:no-store.
// Only resolve the branch while a store is missing or a recent save is ahead
// of inventory (including removal and re-addition of the same store).
export function inventoryWatcher(){
  let key='',attempt=0,due=0,last='',busy=false
  return async function watch(stores,live,current,load,now=Date.now()){
    if(busy)return false
    const published=Date.parse(live?.published_at)
    const recent=live?.catalog?.retailers&&now-published<1800000&&
      !(Date.parse(current.updated)>=published)
    const missing=stores.filter(s=>!current.shopping?.[s.url]).map(s=>s.url)
    if(!recent&&!missing.length){key='';return false}
    const target=JSON.stringify([live?.published_at,stores.map(s=>s.url)])
    if(target!==key){key=target;attempt=due=0;last=''}
    if(now<due)return false
    busy=true
    due=now+(attempt<6?9000:attempt<10?29000:119000)
    attempt++
    try{
      const r=await fetch('https://api.github.com/repos/'+repo+'/git/ref/heads/updates?t='+Math.floor(now/10000),
        {cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)})
      if(!r.ok){
        due=now+60000
        return await load()
      }
      const sha=(await r.json()).object?.sha
      if(!/^[a-f0-9]{40}$/.test(sha)||sha===last||sha===current.commit)return false
      const updated=await load(sha)
      if(updated!==null)last=sha
      return updated
    }catch{due=now+60000;return await load()}
    finally{busy=false}
  }
}
