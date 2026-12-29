import {readFile,rename,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {catalogs,externalProject,validRepo,mediaKey,directory} from '../assets/companions.js'
import {download} from './download.js'
import {parseGaft,checkProjects} from './gaft.js'

const clean=s=>s.replace(/[🤖*`]/gu,'').replace(/\s+/g,' ').trim()
function project(cell){
  const match=/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/.exec(cell)
  if(!match)return
  const name=clean(match[1])
  if(!name||name.length>160)return
  const repo=/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)(?:[/?#]|$)/i.exec(match[2])?.[1]?.replace(/\.git$/i,'')
  if(validRepo(repo))return {name,repo}
  const url=externalProject(match[2])
  if(url)return {name,url}
}
function tables(markdown,visit){
  let section=''
  for(const line of markdown.split(/\r?\n/)){
    if(/^#{1,4} /.test(line))section=line.replace(/^#+\s*(?:[^a-z0-9]+\s*)?/i,'').trim().toLowerCase()
    if(!line.startsWith('|'))continue
    const cells=line.replace(/^\||\|\s*$/g,'').split('|').map(clean)
    visit(section,cells)
  }
}
const companions={
  'DualDex':'Explore a fork of DualScreenDex with additional Pokémon tools.',
  'Pokétch':'Keep Pokétch utilities available on the second screen.',
  'PKForge':'Organize Pokémon and edit saves on Android.',
  'Fanmake Pokémon Maps':'Follow your position on maps for supported Pokémon fan games.',
  'Heimdall':'Customize the lower display with hotkeys, maps and guides.',
  'Hermit Browser':'Keep a lightweight web app or game guide on the other display.'
}
export function parseCodm(markdown){
  const grouped=new Map()
  tables(markdown,(section,[cell,game])=>{
    if(section!=='games'&&section!=='companion apps')return
    const p=project(cell)
    if(!p)return
    const key=mediaKey(p).toLowerCase()
    const row=grouped.get(key)||{...p,games:[],tags:''}
    if(section==='games'){
      if(!game||game.length>300)return
      if(!row.games.includes(game))row.games.push(game)
      row.tags+=' '+p.name
    }else row.companion=p.name
    grouped.set(key,row)
  })
  const entries=[]
  for(const row of grouped.values()){
    const {games,companion}=row
    if(companion){
      row.name=companion
      row.type='Companion'
      row.desc=Object.hasOwn(companions,companion)?companions[companion]:'Second-screen companion for Android handhelds.'
    }else if(games.length>1){
      row.name=row.repo?row.repo.split('/')[1].replaceAll('-',' '):row.name
      row.type='Companion'
      row.desc='Second-screen add-ons for '+games.length+' games, including '+games.slice(0,2).join(' and ')+'.'
    }else{
      row.type=/launcher/i.test(row.name)?'Launcher':/companion|web map|journal|pip-boy/i.test(row.name)?'Companion':'Games'
      row.desc=games[0]===row.name?'Dual-screen Android project. Check the project for setup requirements.':'For '+games[0]+'.'
    }
    delete row.companion
    row.tags=row.tags.trim()
    entries.push(row)
  }
  if(!entries.some(e=>e.games.length)||!entries.some(e=>!e.games.length))throw Error('Missing game or companion table')
  return entries
}
export function parseConfig(markdown){
  const rows=[]
  tables(markdown,(section,[cell,role])=>{
    if(!['emulators','frontend, pc gaming & utilities'].includes(section))return
    const p=project(cell)
    if(!p||!role||role.length>100)return
    const type=section==='emulators'?'Emulator':/launcher/i.test(role)?'Launcher':/PC games/i.test(role)?'App':'Utility'
    const desc=type==='Emulator'?role+' emulator in the AYN Thor setup guide.':role+' for the AYN Thor setup.'
    rows.push({...p,type,desc,tags:role})
  })
  if(!rows.some(e=>e.type==='Emulator')||!rows.some(e=>e.type==='Launcher'))throw Error('Missing Thor Config table')
  return rows
}
export function parseRecomps(markdown){
  const rows=new Map()
  tables(markdown,(section,cells)=>{
    const ready=section==='ready to play'
    if(!ready&&section!=='in progress')return
    const [platform,title,features]=cells.slice(ready?0:1)
    const name=title?.match(/\[([^\]]+)\]\(games-(?:recompiled|in-progress)\//)?.[1]
    const p=project(cells.at(-1))
    if(!name||!p?.repo||!features||features.length>300||!platform)return
    const key=p.repo.toLowerCase()
    if(!rows.has(key))rows.set(key,{name,repo:p.repo,type:'Games',platform,features,
      stage:ready?'Ready to play':'In progress',desc:'Lower screen · '+features})
  })
  if(![...rows.values()].some(r=>r.stage==='Ready to play')||![...rows.values()].some(r=>r.stage==='In progress'))
    throw Error('Missing game status table')
  // The featured projects are not necessarily in the status tables.
  const featured=markdown.split(/^## [^\n]*Made by us\s*$/mi)[1]?.split(/^## /m)[0]||''
  for(const [,cell] of featured.matchAll(/^### (\[.+?\]\(https:\/\/github\.com\/[^)]+\))/gm)){
    const p=project(cell)
    if(p?.repo&&!rows.has(p.repo.toLowerCase()))rows.set(p.repo.toLowerCase(),{...p,type:'Games',desc:'Featured dual-screen project from Thor Recomps.'})
  }
  return [...rows.values()]
}
const parsers={gaft:body=>parseGaft(JSON.parse(body)),codm:parseCodm,thor:parseConfig,recomps:parseRecomps}
export async function refreshDirectory(previous,load=download,request=fetch,now=Date.now()){
  const checked=new Date(now).toISOString(),feeds={},failures=[]
  const gaft={entries:previous.entries||[],checked:previous.gaftChecked||previous.checked}
  const old={...previous.feeds,gaft}
  for(const [id,parse] of Object.entries(parsers)){
    const source=catalogs[id],prior=old[id]
    try{
      const url=id==='gaft'?source.url+'_payload.json':'https://raw.githubusercontent.com/'+source.repo+'/HEAD/README.md'
      const {body}=await load(url)
      const entries=parse(body)
      if(entries.length<(prior?.entries.length||0)*.8)throw Error('Incomplete listing')
      if(id!=='gaft'&&prior?.entries.length){
        const before=new Map(prior.entries.map(e=>[mediaKey(e).toLowerCase(),e]))
        for(const e of entries){
          const original=before.get(mediaKey(e).toLowerCase())
          // Never present the initial backfill as today's releases.
          if(!original)e.date=checked.slice(0,10)
          else if(original.date)e.date=original.date
        }
      }
      feeds[id]={checked,entries}
    }catch(error){
      failures.push(id+' · '+error.message)
      if(prior)feeds[id]=prior
    }
  }
  const all=Object.values(feeds).flatMap(feed=>feed.entries)
  const unique=new Map(all.filter(e=>e.repo).map(e=>[e.repo.toLowerCase(),e]))
  const checks=[...unique.values()].map(({repo})=>({repo}))
  await checkProjects(checks,Object.values(old).flatMap(feed=>feed.entries),request,now)
  const results=new Map(checks.map(row=>[row.repo.toLowerCase(),row]))
  for(const e of all){
    if(!e.repo)continue
    const {repo,...result}=results.get(e.repo.toLowerCase())
    delete e.unavailable;delete e.movedTo
    Object.assign(e,result)
  }
  const {gaft:primary,...others}=feeds
  return {checked,gaftChecked:primary.checked,entries:primary.entries,feeds:others,failures}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const path=process.argv[2]||'data/gaft.json'
  const previous=JSON.parse(await readFile(path,'utf8').catch(()=> '{}'))
  const next=await refreshDirectory(previous)
  const curated=JSON.parse(await readFile('data/apps.json','utf8'))
  const projects=directory(curated,next.entries,next.feeds)
  console.log('GAFT',next.entries.length)
  for(const [id,feed] of Object.entries(next.feeds))console.log(id,feed.entries.length)
  console.log('Unique listings',projects.length)
  if(next.failures.length){
    console.warn('::warning::Using last available data for '+next.failures.join(', '))
    process.exitCode=1
  }
  await writeFile(path+'.tmp',JSON.stringify(next,null,2)+'\n')
  await rename(path+'.tmp',path)
}
