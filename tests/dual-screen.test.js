import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {directory,appLink,appResults,dualStories,mediaKey,catalogs} from '../assets/companions.js'
import {parseCodm,parseConfig,parseRecomps,refreshDirectory} from '../scripts/dual-screen.js'
import {checkProjects,parseGaft} from '../scripts/gaft.js'
import {listingMedia} from '../scripts/app-media.js'

const codm=`## Games
| [Tool A 🤖](https://github.com/Studio/Tools/releases/latest) | Game A | A |
| [Tool B](https://github.com/studio/tools#game-b) | Game B | B |
## Companion Apps
| [Map](https://github.com/dev/Map.git) | game guide |
| [Bogus](https://github.com.evil.org/me/project) | unknown |
| [Download](https://gitlab.com/me/build.apk) | binary |
## License
| [Other](https://github.com/Other/Repo) | not a listing |`
const thor=`### Emulators
| [DS](https://github.com/DEV/MAP/) | DS | GitHub | [Unrelated](https://github.com/other/foo) |
### Frontend, PC gaming & utilities
| [Home](https://github.com/user/launcher) | Dual-screen launcher | GitHub | |
## Known source issues
| [Skip](https://github.com/skip/this) | Issues |`
const games=`## ⭐ Made by us
### [First](https://github.com/studio/tools)
### [Other](https://github.com/studio/other)
## 🟢 Ready to play
| PC | **[Game A](games-recompiled/pc/a/README.md)** | Map | [APK](https://github.com/ignore/download/releases) | [Author](https://github.com/Studio/Tools) |
## 🚧 In progress
| 🔵 | DS | **[New game](games-in-progress/ds/new/README.md)** | Stats | Beta | [file](https://example.com/) | [maker](https://github.com/author/new) |`
const gaft=JSON.stringify([{data:1},['ShallowReactive',2],{'articles-list':3},[4],
  {title:5,category:6,slug:7,date:8,project_page:9},
  'GAFT map','companion','test-map','2026-12-10 08:00','https://github.com/dev/map'])
const request=async()=>({ok:true})
const load=async url=>({body:url.includes('codm2000')?codm:url.includes('dreulavelle')?thor:url.includes('aynthor-recomps')?games:gaft})
const now=Date.parse('2026-12-29T12:00:00Z')

test('parse scoped tables, normalize release and fragment URLs, and group supported titles',()=>{
  const entries=parseCodm(codm)
  assert.equal(entries.length,2)
  assert.deepEqual(entries[0].games,['Game A','Game B'])
  assert.equal(entries[1].repo,'dev/Map')
  assert.deepEqual(parseConfig(thor).map(x=>x.type),['Emulator','Launcher'])
  assert.deepEqual(parseRecomps(games).map(x=>[x.repo,x.stage]),[
    ['Studio/Tools','Ready to play'],['author/new','In progress'],['studio/other',undefined]])
  for(const parse of [parseCodm,parseConfig,parseRecomps])assert.throws(()=>parse('## Maintenance'))
})
test('overlapping sources produce one card with every source and searchable game names',async()=>{
  const snapshot=await refreshDirectory({},load,request,now)
  const apps=directory([['My map','Companion','Dev/Map','Hand-written copy']],snapshot.entries,snapshot.feeds)
  assert.equal(apps.length,5)
  assert.deepEqual(apps[0].sources,['gaft','codm','thor'])
  assert.equal(apps[0].name,'My map')
  assert.deepEqual(appResults(apps,'Games','Game B','name','codm').map(a=>a.repo),['Studio/Tools'])
  assert.equal(dualStories([],apps).length,1)
  assert.equal(dualStories([],apps,'recomps').length,3)
  assert.equal(dualStories([],apps,'thor').filter(s=>s.source==='thor').length,2)
})
test('repeat refresh is stable and an incomplete source keeps its last good copy independently',async()=>{
  const first=await refreshDirectory({},load,request,now)
  const second=await refreshDirectory(first,load,request,now+1000)
  assert.deepEqual(second.feeds.codm.entries,first.feeds.codm.entries)
  const third=await refreshDirectory(second,async url=>{
    if(url.includes('codm2000'))return {body:'broken'}
    if(url.includes('dreulavelle'))return {body:thor.replace('## Known','| [Third](https://github.com/user/new) | Utility | GitHub | |\n## Known')}
    return load(url)
  },request,now+2000)
  assert.equal(third.failures.length,1)
  assert.deepEqual(third.feeds.codm,second.feeds.codm)
  assert.equal(third.feeds.thor.entries.at(-1).date,'2026-12-29')
  assert.equal(third.feeds.thor.entries[0].date,undefined)
})
test('redirects and cross-host aliases merge without merging independent forks',()=>{
  const apps=directory([],[
    {name:'Original',type:'App',repo:'old/name',movedTo:'new/name',slug:'moved',date:'2026-10-10',desc:'Original'},
    {name:'Fallout 4 + Pipboy App',type:'Companion',repo:'',slug:'fallout-4',date:'2026-10-10',desc:'Pairing'}
  ],{codm:{entries:[
    {name:'Moved',repo:'New/Name',type:'App',desc:'Moved'},
    {name:'Original fork',repo:'fork/name',type:'App',desc:'Fork'},
    {name:'Fallout Pip-Boy',url:'https://www.nexusmods.com/fallout4/mods/67428',type:'App',desc:'Guide'}
  ]}})
  assert.equal(apps.length,3)
  assert.equal(appLink(apps[0]),'https://github.com/new/name')
  assert.equal(appLink(apps[1]),'https://www.nexusmods.com/fallout4/mods/67428')
})
test('published seed has four live catalogs, no repeated targets or titles, and every Thor Recomps project in Games',async()=>{
  const read=async file=>JSON.parse(await readFile(new URL('../data/'+file+'.json',import.meta.url)))
  const snapshot=await read('gaft')
  const apps=directory(await read('apps'),snapshot.entries,snapshot.feeds)
  for(const id of Object.keys(catalogs))assert(apps.some(a=>a.sources.includes(id)))
  for(const key of [a=>appLink(a).toLowerCase(),a=>mediaKey(a).toLowerCase(),a=>a.name.toLowerCase().replace(/[^a-z0-9]/g,'')]){
    assert.equal(new Set(apps.map(key)).size,apps.length)
  }
  const games=appResults(apps,'Games','','name','recomps')
  assert.equal(games.length,snapshot.feeds.recomps.entries.length)
  assert.equal(new Set(dualStories([],apps).map(s=>s.url)).size,dualStories([],apps).length)
  const media=await read('app-media')
  for(const app of apps){
    const thumbnail=media[mediaKey(app)]
    assert.match(thumbnail.image,/^data:image\/(webp|svg\+xml);base64,/,app.name)
    assert(thumbnail.illustration||thumbnail.source?.startsWith('https://'),app.name)
  }
})
test('GAFT validates links, skips drafts, keeps games, and only follows preview paths within each listing',()=>{
  const table=JSON.parse(gaft)
  table[4].media=10
  table.push([11],{type:12,url:13},'image','/content/test-map/cover.webp')
  table[3].push(14,16)
  table.push({...table[4],category:15,slug:18,project_page:19},'game',{...table[4],_draft:17},true,'other-game','https://example.org/download')
  const rows=parseGaft(table)
  assert.deepEqual(rows.map(a=>a.type),['Companion','Games'])
  assert.equal(rows[0].preview,catalogs.gaft.url+'content/test-map/cover.webp')
  assert.equal(rows[1].preview,undefined)
  assert.equal(appLink(rows[1]),catalogs.gaft.url+'project/other-game/')
  assert.throws(()=>parseGaft([]))
})
test('the daily repository check keeps outages cached and follows confirmed project moves',async()=>{
  const row=()=>parseGaft(JSON.parse(gaft))[0]
  const first=row(),cached=row(),offline=row(),restored=row()
  await checkProjects([first],[],async()=>({status:404}),now)
  assert.equal(appLink(first),catalogs.gaft.url+'project/test-map/')
  await checkProjects([cached],[first],request,now+1000)
  await checkProjects([offline],[cached],async()=>({status:429}),now+86400000)
  assert.equal(appLink(offline),appLink(first))
  await checkProjects([restored],[offline],async()=>({status:301,headers:new Headers({location:'https://github.com/new-owner/map'})}),now+86400001)
  assert.equal(appLink(directory([],[restored])[0]),'https://github.com/new-owner/map')
})
test('artwork is reused on unchanged URLs and preserved when new previews fail',async()=>{
  const old={image:'prior',source:'old'}
  let calls=0
  const failed=async()=>{calls++;throw Error('unavailable')}
  assert.deepEqual(await listingMedia({preview:'old'},old,failed),old)
  assert.equal(calls,0)
  assert.deepEqual(await listingMedia({preview:'new'},old,failed),old)
  assert.equal(calls,1)
  assert.deepEqual(await listingMedia({repo:'dev/map'},{},failed,async()=>old),old)
})
test('directory search matches accents, combines keywords and preserves featured order',()=>{
  const apps=[{name:'Zulu',type:'App'},{name:'Pokémon',type:'Companion',tags:'maps',date:'2026-10-01'}]
  assert.equal(appResults(apps,'Companion','pokemon maps','name').length,1)
  assert.equal(appResults(apps,'App','pokemon','name').length,0)
  for(const sort of ['recent','name'])assert.equal(appResults(apps,'All','',sort)[0].name,'Pokémon')
  assert.equal(apps[0].name,'Zulu')
})
