import {safeUrl,videoPreview} from '../lib.js?v=community17'

const week=7*24*60*60*1000
const handheld=/handheld|firmware|retroarch|muos|anbernic|retroid|\bayn\b|emulat|mangmi|pocket|powkiddy|miyoo|gammaos|ayaneo|steam deck|rog ally|legion go|trimui/i

// Count distinct publishers using the same subject phrase. Keep model numbers
// with their names so e.g. Flip 2 and Flip 3 don't count as the same launch.
function subjects(title){
  const words=title.toLowerCase().replace(/['’]s\b/g,'').replace(/([a-z])\s+(\d+)/g,'$1$2')
    .match(/[a-z0-9]+/g)||[]
  const keys=[]
  const generic=/^(a|an|the|of|for|and|to|it|its|in|on|at|is|with|new|now|this|first|look|hands|pre|orders?|release|date|price|launch|review|best|retro|gaming|handhelds?|announces?|reveals?)$/
  for(let i=1;i<words.length;i++){
    if(generic.test(words[i-1])||generic.test(words[i]))continue
    const phrase=words[i-1]+' '+words[i]
    if(phrase!=='retroid pocket'&&phrase!=='ayaneo pocket')keys.push(phrase)
  }
  return keys
}

export function communityHighlights(stories,now=Date.now()){
  const recent=[],publishers=new Map()
  for(const item of stories){
    const time=Date.parse(item.date)
    if(!Number.isFinite(time)||time>now||!safeUrl(item.url))continue
    const video=videoPreview(item.url)
    const weekly=time>=now-week
    const keys=weekly?subjects(item.title):[]
    for(const key of keys){
      if(!publishers.has(key))publishers.set(key,new Set())
      publishers.get(key).add(item.source)
    }
    if(!video&&(item.category!=='Announcements'||!handheld.test(item.title)))continue
    // Different YouTube URL formats can lead to the same video.
    const url=new URL(item.url)
    url.hash=''
    for(const key of [...url.searchParams.keys()])if(/^(utm_|fbclid$|gclid$)/i.test(key))url.searchParams.delete(key)
    url.search=url.searchParams.toString()
    const id=video?.thumbnail||url.href
    recent.push({item,id,time,weekly,video:!!video,keys})
  }
  recent.sort((a,b)=>b.time-a.time)
  const videos=recent.filter(row=>row.video)
  const announcements=recent.filter(row=>!row.video)
  function top(rows){
    const candidates=rows.filter(row=>row.weekly&&row.id!==rows[0].id)
    for(const row of candidates){
      row.coverage=Math.max(1,...row.keys.map(key=>publishers.get(key).size))
    }
    // If an older feed has no views yet, fall back to coverage. On ties
    // prefer the newest item. Review scores rate hardware, not posts.
    return candidates.sort((a,b)=>(b.item.views??0)-(a.item.views??0)||
      b.coverage-a.coverage||(b.item.comments??0)-(a.item.comments??0))[0]
  }
  const announcement=top(announcements),video=top(videos)
  return [
    {label:'Freshest Headline',icon:'Radio',item:announcements[0]?.item},
    {label:'Hot off the GPU',icon:'Play',item:videos[0]?.item},
    {label:'Talk of the threads',icon:'Star',item:announcement?.item,coverage:announcement?.coverage},
    {label:'Top snack and drink companion',icon:'Star',item:video?.item,coverage:video?.coverage}
  ]
}
