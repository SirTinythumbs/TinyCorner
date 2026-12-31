import {storyImageUrl,safeUrl,videoPreview} from '../lib.js'
import {articleImage} from './parse.js'
import {download} from './download.js'

// Only read links belonging to the configured publisher. GitHub release
// feeds use the project's repository instead of the publisher's home page.
function allowed(source,href){
  if(!safeUrl(href))return false
  const url=new URL(href)
  const domain=new URL(source.url).hostname.replace(/^www\./,'')
  if(url.hostname===domain||url.hostname.endsWith('.'+domain))return true
  const repo=source.feed?.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/releases\.atom$/)?.[1]
  return repo&&url.hostname==='github.com'&&url.pathname.startsWith('/'+repo+'/releases/tag/')
}

// Keep working URLs through short RSS windows and temporary publisher outages.
// Page lookups have a separate, bounded budget. An image is never required
// for publishing a story, and no visitor has to load the linked article.
export async function fillThumbnails(news,sources,{
  previous={},cache={},read=download,now=Date.now(),limit=80,budgetMs=50000
}={}){
  const deadline=Date.now()+budgetMs,groups=new Map(),pending=new Map()
  for(const source of sources){
    if(!source.active)continue
    const old=new Map((previous[source.id]||[]).map(item=>[item.url,item]))
    for(const item of news[source.id]||[]){
      if(videoPreview(item.url)?.thumbnail)continue
      const prior=old.get(item.url)
      const image=storyImageUrl(item.thumbnail)||storyImageUrl(prior?.thumbnail)||storyImageUrl(cache[item.url])
      if(image){
        item.thumbnail=image
        delete item.thumbnailChecked
        continue
      }
      delete item.thumbnail
      if(prior?.thumbnailChecked)item.thumbnailChecked=prior.thumbnailChecked
      if(now-item.thumbnailChecked<86400000||!allowed(source,item.url))continue
      if(pending.has(item.url)){pending.get(item.url).push(item);continue}
      pending.set(item.url,[item])
      const host=new URL(item.url).hostname
      if(!groups.has(host))groups.set(host,[])
      groups.get(host).push(item)
    }
  }
  const queue=[...groups.values()]
  // Try new links before retrying old misses. Rotate publishers after each
  // request and stop contacting a host after repeated failures in this run.
  for(const group of queue)group.sort((a,b)=>(a.thumbnailChecked||0)-(b.thumbnailChecked||0)||b.date.localeCompare(a.date))
  const failures=new Map()
  let checked=0,found=0
  async function worker(){
    while(queue.length&&checked<limit&&Date.now()<deadline){
      const group=queue.shift(),item=group.shift()
      checked++
      let image
      try{
        const {body}=await read(item.url,0)
        image=articleImage(body,item.url)
        failures.delete(group)
      }catch{
        failures.set(group,(failures.get(group)||0)+1)
      }
      for(const entry of pending.get(item.url)){
        if(image){
          entry.thumbnail=image
          delete entry.thumbnailChecked
        }else entry.thumbnailChecked=now
      }
      if(image)found++
      if(group.length&&(failures.get(group)||0)<2)queue.push(group)
    }
  }
  await Promise.all(Array.from({length:5},worker))
  return {checked,found}
}
