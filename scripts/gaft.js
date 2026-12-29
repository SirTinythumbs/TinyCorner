import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {gaftHome,validSlug,validRepo} from '../assets/companions.js'
import {download} from './download.js'

const types={app:'App',tool:'Utility',emulator:'Emulator',companion:'Companion',game:'Games'}
const titles={'dragon-ball-z-buus-fury':"Dragon Ball Z: Buu’s Fury",'ayn-thor-wow-launcher':'WoW Forever for Android',
  stardew:'Stardew Valley · Thor mods','cinderbox-ds':'Thor Dual Screen for Cinderbox'}
const launchers=new Set(['walkthor','ayn-thor-wow-launcher','dualscreen-launcher'])
const notes=JSON.parse(await readFile(new URL('../data/app-notes.json',import.meta.url),'utf8'))

// Nuxt's payload is a table of references. Follow just the public metadata,
// never the article body, page scripts, downloads or arbitrary external URLs.
export function parseGaft(table){
  const data=table[table[0]?.data]
  const list=table[table[data?.[1]]?.['articles-list']]
  if(!Array.isArray(list)||list.length>5000)throw Error('Unrecognized GAFT payload')
  const rows=[]
  for(const index of list){
    const item=table[index]
    const field=k=>table[item?.[k]]
    const category=field('category'),slug=field('slug'),name=field('title')
    if(!Object.hasOwn(types,category)||slug==='cia-nds-decryptor'||field('_draft')||field('_partial'))continue
    const date=String(field('date')).slice(0,10)
    if(!validSlug(slug)||typeof name!=='string'||!name.trim()||name.length>160||
       !/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date)))continue
    const match=/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)(?:\/|$)/i.exec(field('project_page'))
    // GAFT's emulator article currently points to the separate add-on collection.
    const repo=slug==='eden-duo'&&match?.[1]==='igawa6/eden-duo-companions'?'igawa6/eden-duo':
      validRepo(match?.[1])?match[1]:''
    const tags=(field('tags')||[]).map(i=>table[i]).filter(t=>typeof t==='string'&&t.length<48).slice(0,10)
    const type=launchers.has(slug)?'Launcher':types[category]
    const desc=Object.hasOwn(notes,slug)?notes[slug]:tags.join(' · ')||'See the GAFT listing for setup and compatibility.'
    const row={slug,name:Object.hasOwn(titles,slug)?titles[slug]:name.trim(),type,repo,date,desc,tags:tags.join(' ')}
    for(const ref of field('media')||[]){
      const media=table[ref],url=table[media?.url]
      if(table[media?.type]!=='image'||typeof url!=='string')continue
      if(url.startsWith('/content/'+slug+'/')&&/^\/content\/[\w-]+\/[\w-]+\.(webp|png|jpe?g)$/i.test(url))
        row.preview=gaftHome+url.slice(1)
      else if((repo&&url.startsWith('https://raw.githubusercontent.com/'+repo+'/')&&
        /^[\w./-]+\.(webp|png|jpe?g)$/i.test(url.slice(8))&&!url.includes('..'))||
        /^https:\/\/github\.com\/user-attachments\/assets\/[a-f\d-]+$/i.test(url))row.preview=url
      if(row.preview)break
    }
    rows.push(row)
  }
  if(!rows.some(row=>row.type==='Companion'))throw Error('Missing GAFT companions')
  return rows
}

export async function checkProjects(entries,previous,request=fetch,now=Date.now()){
  const prior=new Map(previous.map(row=>[row.repo,row]))
  const pending=[]
  for(const row of entries){
    if(!row.repo)continue
    const old=prior.get(row.repo)
    if(old?.unavailable)row.unavailable=true
    if(old?.verified)row.verified=old.verified
    if(old?.movedTo)row.movedTo=old.movedTo
    if(!row.verified||now-Date.parse(row.verified)>=86400000)pending.push(row)
  }
  // Recheck new and expired project links, retaining the last result on
  // throttling and network outages. The guide remains available independently.
  for(let i=0;i<pending.length;i+=3){
    await Promise.all(pending.slice(i,i+3).map(async row=>{
      try{
        const r=await request('https://github.com/'+row.repo,{method:'HEAD',signal:AbortSignal.timeout(5000),redirect:'manual'})
        if(r.status===404||r.status===410)row.unavailable=true
        else if(r.status===301){
          const target=r.headers.get('location')?.match(/^https:\/\/github\.com\/([^?#]+)$/)?.[1]
          if(!validRepo(target))return
          row.movedTo=target
          delete row.unavailable
        }
        else if(r.ok){delete row.unavailable;delete row.movedTo}
        else return
        row.verified=new Date(now).toISOString()
      }catch{}
    }))
  }
}
export async function refreshGaft(previous,load=download,request=fetch){
  const {body}=await load(gaftHome+'_payload.json')
  const entries=parseGaft(JSON.parse(body))
  if(entries.length<previous.entries.length*.8)throw Error('Incomplete GAFT index')
  await checkProjects(entries,previous.entries,request)
  return {checked:new Date().toISOString(),entries}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const path=process.argv[2]||'data/gaft.json'
  const previous=JSON.parse(await readFile(path,'utf8').catch(()=> '{"entries":[]}'))
  const next={...previous,...await refreshGaft(previous)}
  next.gaftChecked=next.checked
  await writeFile(path,JSON.stringify(next,null,2)+'\n')
  console.log('GAFT listings:',next.entries.length)
}
