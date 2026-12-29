export const gaftHome='https://andreyvelsk.github.io/GAFT/'
export const catalogs={
  gaft:{name:'GAFT',url:gaftHome},
  codm:{name:'Dual-Screen Games',repo:'codm2000/Dual-Screen-Games'},
  thor:{name:'AYN Thor Config',repo:'dreulavelle/ayn-thor-config'},
  recomps:{name:'Thor Recomps',repo:'aynthor-recomps/aynthor-dualscreen-recomps'}
}
export const catalogLink=id=>catalogs[id].url||'https://github.com/'+catalogs[id].repo
export const appSymbols={All:'LayoutGrid',Utility:'Monitor',Launcher:'Play',Companion:'DualScreen',Emulator:'Gamepad2',App:'Library',Games:'Gamepad2'}
export const validRepo=repo=>typeof repo==='string'&&/^[\w-]+\/[\w-][\w.-]*$/.test(repo)
export const validSlug=slug=>typeof slug==='string'&&/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)
export const gaftLink=slug=>gaftHome+'project/'+slug+'/'
const projectHosts=new Set(['www.nexusmods.com','modrinth.com','gitlab.com','christt105.itch.io','play.google.com',
  'dolphin-emu.org','git.eden-emu.dev','www.ppsspp.org','buildbot.libretro.com'])
export function externalProject(value){
  try{
    const url=new URL(value)
    if(url.protocol!=='https:'||!projectHosts.has(url.hostname)||url.port||url.username||url.password||
       /\.(apk|zip|exe|bin|7z|tar|gz)$/i.test(url.pathname))return ''
    url.hash=''
    const id=url.searchParams.get('id')
    url.search=''
    if(url.hostname==='play.google.com'&&id)url.searchParams.set('id',id)
    return url.href.replace(/\/$/,'')
  }catch{return ''}
}
export function appLink(app){
  if(app.repo&&!app.unavailable)return 'https://github.com/'+app.repo
  return externalProject(app.url)||(app.slug?gaftLink(app.slug):catalogLink(app.sources[0]))
}
export const mediaKey=app=>app.repo||(app.slug?'gaft:'+app.slug:app.url)
const fold=s=>s.normalize('NFKD').replace(/\p{Mark}/gu,'').toLowerCase()
function nameKey(s){
  const key=fold(s).replace(/[^a-z0-9]/g,'')
  return key==='fallout4pipboyapp'?'falloutpipboy':key
}

// A repository can cover dozens of games. Merge the project once, keeping
// every source and search term. A fork with its own repo is a separate project.
export function directory(curated,imports=[],feeds={}){
  const apps=new Map(),byName=new Map(),seen=new Set()
  function add(row,source){
    // Older snapshots still use the previous category name.
    if(row?.type==='System')row={...row,type:'Utility'}
    if(!Object.hasOwn(appSymbols,row?.type)||row.type==='All'||typeof row.name!=='string'||!row.name||
       typeof row.desc!=='string'||(row.repo&&!validRepo(row.repo))||
       (row.date&&!/^\d{4}-\d\d-\d\d$/.test(row.date)))return
    const repo=validRepo(row.movedTo)?row.movedTo:row.repo
    const url=externalProject(row.url)
    if(!repo&&!url&&!row.slug)return
    const key=mediaKey({...row,repo,url}).toLowerCase()
    const normalized=nameKey(row.name)
    const named=normalized&&byName.get(normalized)
    const existing=apps.get(key)||((!repo||!named?.repo||named.unavailable)&&named)
    const app=existing||{...row,repo,url,sources:[]}
    if(existing){
      if(!app.slug&&row.slug)Object.assign(app,{slug:row.slug,preview:row.preview,unavailable:row.unavailable})
      if(!app.url&&url)app.url=url
      if(!app.repo&&repo)app.repo=repo
      if(row.date&&(!app.date||row.date<app.date)&&!app.slug)app.date=row.date
      if(row.slug)app.date=row.date
      if(row.platform)app.platform=row.platform
      if(row.stage)app.stage=row.stage
      if(source==='recomps')app.gameTitle=row.name
      if(row.games)app.games=row.games
      if(row.features)app.features=row.features
      app.tags=[app.tags,row.name,row.tags].filter(Boolean).join(' ')
    }
    if(source&&!app.sources.includes(source))app.sources.push(source)
    apps.set(key,app)
    if(normalized)byName.set(normalized,app)
  }
  for(const [name,type,repo,desc] of curated)add({name,type,repo,desc})
  for(const row of imports){
    if(!validSlug(row?.slug)||seen.has(row.slug)||!row.date)continue
    seen.add(row.slug)
    add(row,'gaft')
  }
  for(const id of ['recomps','codm','thor']){
    for(const row of feeds[id]?.entries||[])if(row&&!row.slug)add(row,id)
  }
  return [...new Set(apps.values())]
}
export function matchesText(query,...fields){
  const text=fold(fields.join(' '))
  return fold(query).trim().split(/\s+/).every(word=>text.includes(word))
}
export function appResults(apps,type,query,sort,source=''){
  const rows=apps.filter(a=>(type==='All'||a.type===type||type==='Games'&&(a.sources?.includes('recomps')||a.games?.length))&&
    (!source||a.sources?.includes(source))&&matchesText(query,a.name,a.type,a.repo,a.desc,a.tags,a.games,a.platform,a.features,a.stage))
  const az=(a,b)=>a.name.localeCompare(b.name,'en')
  if(sort==='name')rows.sort(az)
  if(sort==='recent')rows.sort((a,b)=>(b.date||'').localeCompare(a.date||'')||az(a,b))
  return rows
}
export function dualStories(stories,apps,source=''){
  const single=Object.hasOwn(catalogs,source)
  const listings=apps.filter(a=>single?a.sources?.includes(source):a.date&&(a.slug||a.sources?.length)).map(a=>({
    title:a.name,category:a.type,source:single?source:a.slug?'gaft':a.sources[0],
    date:a.date?a.date+'T12:00:00Z':'',url:a.slug&&(!single||source==='gaft')?gaftLink(a.slug):appLink(a),app:a
  }))
  return [...listings,...stories.filter(s=>/dual[ -]?screen|second[ -]?screen|\bthor\b|pocket (duo|ds)\b|\brg[ -]?ds\b/i.test(s.title))]
    .sort((a,b)=>b.date.localeCompare(a.date))
}
