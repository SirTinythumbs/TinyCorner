import {accessoryCatalog,accessoryGroups,accessoryMatches,accessoryText} from './assets/accessory-catalog.js?v=1'
import {homeModels,homeCatalog,homeMatches,homeText,homeGroups,homePhoto as homePhotoPath,homeArt,inventoryNote} from './assets/home-consoles.js?v=9'
import {steamStore} from './assets/home-stock.js?v=2'
import {consoleStores,observed,withConsoleOffers} from './assets/home-offers.js?v=4'
import {homeMasks,homeAsset} from './assets/home-masks.js?v=5'
import {contactPage} from './assets/contact.js?v=5'
import {topics,infoMarkup} from './info.js?v=photos7-catalog91-dual4'
import {directory,appLink,catalogs,catalogLink,gaftLink,appSymbols,appResults,mediaKey,dualStories,matchesText} from './assets/companions.js?v=4'
import {snapshotUrl,inventoryUrl,newerSnapshot,inventoryWatcher,inventoryFeeds} from './inventory.js?v=2'
import {defaultStores,shoppingRows,listingGroups,hasListings} from './shopping.js?v=5'
import {historyFile,recordPrices,priceSeries,annotatePrices} from './price-history.js?v=5'
import {mountGallery,variantListings,renderVariants,selectedOffer,bookmarkVariant,savedDevice,bookmarkKey,readBookmarks,savedTiles,savedThumbnail} from './assets/product-view.js?v=11'
import {cardArtwork} from './assets/backdrops.js?v=photos6'
import {icon,sprite} from './assets/icons.js?v=split1-star1'
import {communityHighlights} from './assets/community-highlights.js?v=2'
import {mountDesktop} from './assets/desktop.js?v=fun10-split1-star1-wrap1-modes1-clock2'
import {createViewer,viewerId} from './assets/reader.js?v=6'
import {createBamLauncher} from './assets/bam-launcher.js?v=5'
import {createFunZone,createGamePlayer} from './assets/fun-zone.js?v=49-bam'
import {createFinder,catalogFilter,catalogSettings} from './assets/find.js?v=8'
import {frontViews} from './assets/front-views.js?v=photos9home3'
import {readLive,preferredFeed,catalogView,visibleBookmarks} from './live.js?v=3'
import {benchmarks,withChip} from './benchmarks.js?v=auto1'
import { discoverDevices, deviceKey, combine, planRevert, defaults, safeUrl, videoPreview, storyImageUrl, normalize, category, aggregate, isGuide, usesFeed, reviewMatch, sourceList, isNewListing, retailerList } from './lib.js?v=community20'

const $=s=>document.querySelector(s)
const modal=$('#modal')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const consolePrice=value=>`<span class="console-price">${price(value)}</span>`
const button=(action,body,cl='',label='',extra='')=>`<button type="button" class="${cl}" data-action="${action}" ${label?`title="${esc(label)}" aria-label="${esc(label)}"`:''} ${extra}>${body}</button>`
const link=(url,body,cl='')=>`<a class="${cl}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${body}</a>`
const option=(v,text,current)=>`<option value="${esc(v)}" ${current===v?'selected':''}>${esc(text)}</option>`
const date=s=>new Date(s).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
const initial='2026-12-28T22:15:00Z'
let toastTimer
function toast(s){
  if(modal.open){
    const parent=modal.querySelector('.pad')
    if(parent){
      if(!parent.querySelector('output'))parent.insertAdjacentHTML('beforeend','<output role="status"></output>')
      parent.querySelector('output').textContent=s
      return
    }
  }
  $('#toast').textContent=s
  $('#toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3600)
}
function read(k,fallback){try{return JSON.parse(localStorage.getItem('tt.'+k))??fallback}catch{return fallback}}
function save(k,v){try{localStorage.setItem('tt.'+k,JSON.stringify(v))}catch{toast('Browser storage is full or unavailable. Changes apply to this tab only.')}}
const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
const admin=location.origin==='https://admin.tinythumbs.blog'
const asset=path=>new URL(path,import.meta.url).href
// The editor runs on a separate origin. Resolve photos against the shared app.
function homePhoto(device){
  const path=homePhotoPath(device)
  return path?asset(path):''
}
if(admin){
  // The separate admin host supplies its own sign-in markup.
  document.title='Tinythumbs · Owner sign-in'
  const wordmark=$('#access .logo b')
  if(wordmark)wordmark.textContent='thumbs'
}else{
  // Drop any old tab-scoped editor credentials from before the domain split.
  try{sessionStorage.removeItem('tinycorner.session');sessionStorage.removeItem('tinycorner.oauth')}catch{}
}
const firstLive=local?null:readLive().catch(()=>null)
const creditsData=fetch(asset('data/credits.json')).then(r=>r.json()).catch(()=>({}))
const defaultAbout=fetch(asset('data/about.txt')).then(r=>r.ok?r.text():null).catch(()=>null)
const [base,photos,seed,curatedApps,shared,gaftSeed,accessoryData]=await Promise.all(['devices','photos','news','apps','overrides','gaft','accessories'].map(n=>fetch(asset('data/'+n+'.json'),n==='overrides'?{cache:'no-store'}:{}).then(r=>r.json()).catch(error=>{
  if(n==='gaft')return {entries:[]}
  throw error
})))
let gaft=gaftSeed,apps=directory(curatedApps,gaft.entries,gaft.feeds)
const catalogOptions=selected=>Object.entries(catalogs).map(([id,c])=>option(id,c.name,selected)).join('')
let appSource=''
let live=null,checkingLive=false,lastStaticCheck=Date.now()
const watchInventory=inventoryWatcher()
let current=read('latest',{})
let devices=[],byId={},hiddenDevices=[]
let session=null, pending=false
let changes, sources, personal
let sourceTab='Publishers'
const disabledStores=new Set(read('disabledStores',[]))
const stores=()=>changes.retailers??defaultStores
const inventoryStores=()=>[...stores(),...[steamStore,...consoleStores].filter(extra=>!stores().some(s=>s.url===extra.url))]
let localShopping=local?read('localShopping',{}):{}
const shoppingData=()=>inventoryFeeds(current.shopping,localShopping)
function applyShared(data){
  changes={edits:data.edits,removed:data.removed}
  if(data.retailers)changes.retailers=retailerList(data.retailers)
  for(const {key} of topics)if(typeof data[key]==='string')changes[key]=data[key]
  sources=sourceList(data.sources??defaults)
  personal=data.reviews??[]
}
applyShared(shared)
function sharedState(){
  return {...changes,sources,reviews:personal}
}
let committed=structuredClone(sharedState())
function busy(value){
  pending=value
  document.body.classList.toggle('publishing',value)
  modal.setAttribute('aria-busy',String(value))
}
async function publish(message){
  if(!session||pending)return false
  const next=structuredClone(sharedState())
  busy(true)
  try{
    await session.publish(next,message)
    committed=next
  }catch(error){
    applyShared(structuredClone(committed))
    rebuild();render()
    toast(error.message)
    return false
  }finally{busy(false)}
  modal.close()
  rebuild();render()
  toast('Saved to GitHub. The public site will update shortly.')
  setTimeout(()=>checkLive(),1200)
  return true
}
async function signIn(resume=false){
  if(!admin||pending||window.top!==window.self)return
  busy(true)
  try{
    const {connect,startLogin}=await import('./publisher.js?v=admin1')
    if(!resume){await startLogin();return}
    const editor=await connect()
    if(!editor)return
    applyShared(editor.state)
    committed=structuredClone(sharedState())
    session=editor
    if(!validNewsSource(newsSource))newsSource=''
    modal.close();rebuild();render();refresh()
    toast('Signed in as SirTinythumbs. Saves publish to everyone.')
  }catch(error){
    dialog(`<div class="pad"><h2 id="dialogTitle">GitHub sign-in</h2><p>${esc(error.message)}</p>
      <div class="row end">${button('close','Close','btn')}${button('login','Try again','btn primary')}</div></div>`)
  }finally{busy(false);$('#owner-login').disabled=false}
}
async function signOut(){
  const editor=session
  session=null;modal.close();rebuild();render()
  if(!editor)return
  try{await editor.logout();toast('Signed out of TinyCorner.')}
  catch{toast('Signed out locally. The server session expires within four hours.')}
}
function handheldModels(edits){
  const published=combine(base,[],edits,[])
  const enabled=new Set(active().map(s=>s.id))
  const automatic=(current.extra||[]).filter(d=>isNewListing(d,base)&&(!d.source||enabled.has(d.source)))
  automatic.push(...discoverDevices(articles(),[...published,...automatic]))
  return combine(base,automatic,edits,[])
}
function rebuildDevices(){
  const all=handheldModels(changes.edits).map(d=>withChip(d,current.chipHints))
  hiddenDevices=all.filter(d=>changes.removed.includes(d.id))
  devices=all.filter(d=>!changes.removed.includes(d.id))
  devices.sort((a,b)=>Number(b.id.startsWith('custom-'))-Number(a.id.startsWith('custom-')))
  byId=Object.fromEntries(devices.map(d=>[d.id,d]))
  groupOptions.Brand=unique([...primaryBrands,...devices.map(d=>d.brand)])
  groupOptions.Chipset=unique(devices.map(d=>d.chip)).sort()
}
async function loadSnapshot(commit){
  try{
    const response=await fetch(inventoryUrl(commit),{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(9000)})
    if(!response.ok)return null
    const snapshot=await response.json()
    if(!newerSnapshot(snapshot,current))return false
    if(commit)snapshot.commit=commit
    current=snapshot
    save('latest',current)
    for(const [id,entry] of Object.entries(snapshot.stock||{})){
      if(!offers[id]||offers[id].checked<entry.checked)offers[id]=entry
    }
    ratings={...snapshot.ratings,...ratings}
    return true
  }catch{return null}
}
const sourcesById=id=>sources.find(s=>s.id===id)

let feeds=read('publishedFeeds',{}),offers=read('stock',{}),ratings=read('ratings',{})
const saved=readBookmarks(read('bookmarks',null),read('saved',[]),read('savedVariants',{}))
const savedCount=()=>visibleBookmarks(Array.from(saved.values(),entry=>entry.id),allById)
function storeBookmarks(){
  save('bookmarks',[...saved.values()])
  header()
}
let compare=[],theme=read('desktopTheme','light')
let topic='All',newsSource='',newsQuery='',appType='All',appQuery='',appSort='featured',showHardware=false,openId,refreshing=false
const unique=a=>[...new Set(a)]
const price=n=>n==null?'Check price':'$'+n.toLocaleString('en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})
const title=d=>d.brand+' '+d.name
const display=d=>d.screen.length?d.screen.map(x=>x+'″').join(' + '):'Unknown'
const storeName=d=>new URL(d.url).hostname.replace('www.','')
const info=d=>({checked:initial,...d,...(d.manual?{}:offers[d.id])})
const active=()=>sources.filter(s=>s.active)
const activeFeeds=()=>active().filter(usesFeed)
const validNewsSource=id=>typeof id==='string'&&(
  (topic==='Dual Screen'&&Object.hasOwn(catalogs,id))||activeFeeds().some(s=>s.id===id))
function articles(){
  return activeFeeds().flatMap(s=>{
    const data=(feeds[s.id]?.address===(s.feed||s.url)?feeds[s.id]?.items:null)??(defaults.find(def=>def.id===s.id)?.feed===s.feed?seed[s.id]:null)??[]
    return data.map(a=>({...a,source:s.id,category:category(a.title)}))
  }).sort((a,b)=>b.date.localeCompare(a.date))
}
let catalog=[],homeDevices=[],accessories=[],allById={}
function rebuild(){
  rebuildDevices()
  const stories=articles()
  const ids=new Set(active().map(s=>s.id)),found={}
  for(const a of stories){
    const model=reviewMatch(a.title,devices)
    if(model)(found[model.id]??=[]).push(a)
  }
  const inventory=shoppingData()
  catalog=devices.map(d=>{
    const links=new Map()
    for(const r of [...(found[d.id]||[]),...d.reviews,...personal.filter(p=>p.device===d.id)]){
      if(ids.has(r.source))links.set(r.url,{...r,score:isGuide(r)?null:r.score??ratings[r.url]?.score})
    }
    const reviews=[...links.values()]
    const original=info(d)
    const shopping=shoppingRows(original,stores(),disabledStores,inventory)
    const best=shopping[0]
    const managed=[...defaultStores,...stores()].some(s=>d.url.startsWith(s.url+'products/'))
    const pricing=best?{price:best.stale?null:best.price,stock:best.stale?'Check store':best.stock}:
      managed?{price:null,stock:'Check store'}:{}
    return {...original,...pricing,shopping,managed,reviews,...aggregate(reviews)}
  })
  const sellers=inventoryStores()
  homeDevices=homeCatalog(catalog,sources,stories,{feeds:inventory,stores:sellers,disabled:disabledStores,personal,ratings,models:homeModels(changes)})
    .map(d=>withConsoleOffers(d,sellers,disabledStores))
  accessories=accessoryCatalog(accessoryData,{feeds:inventory,stores:sellers,disabled:disabledStores,sources,stories,personal,ratings})
  allById=Object.fromEntries([...homeDevices,...catalog,...accessories].map(d=>[d.id,d]))
  compare=compare.filter(id=>Object.hasOwn(allById,id))
}
const get=id=>Object.hasOwn(allById,id)?allById[id]:undefined
const homeDevice=id=>homeDevices.find(d=>d.id===id)
const compareHome=new Set()
const compared=id=>compareHome.has(id)?homeDevice(id)||get(id):get(id)
const openDevice=()=>modal.dataset.view==='console'?homeDevice(openId):get(openId)
const handheldsTitle='Handheld Explorinator'
const navItems=[['handhelds','SplitControllers','Handhelds'],['dual','DualScreen','Dual Screen'],['consoles','Monitor','Home Consoles'],['accessories','Gamepad2','Accessories'],['community','Radio','Community'],['fun','Star','TinyCade'],['sources','Library','Sources'],['saved','Bookmark','Saved'],['contact','Mail','Contact Me']]
const consoles=()=>homeDevices
function desktopSearch(q){
  const words=q.toLowerCase().split(/\s+/).map(normalize)
  const includes=value=>words.every(word=>normalize(value).includes(word))
  const devices=catalog.filter(d=>includes(searchable(d))).slice(0,5)
  const publishers=active().filter(s=>includes(s.name)).slice(0,2)
  const news=articles().filter(a=>includes(a.title)).slice(0,3)
  const companions=apps.filter(a=>includes(a.name)).slice(0,2)
  const group=(label,rows)=>rows.length?'<small>'+label+'</small>'+rows.join(''):''
  return group('Handhelds',devices.map(d=>`<button data-device="${esc(d.id)}">${icon('SplitControllers')}<span>${esc(title(d))}</span></button>`))+
    group('Home Consoles',consoles().filter(d=>includes(homeText(d))).map(d=>
      `<button data-action="console:${esc(d.id)}">${icon('Monitor')}<span>${esc(title(d))}</span></button>`))+
    group('Accessories',accessories.filter(d=>includes(accessoryText(d))).slice(0,5).map(d=>
      `<button data-action="open:${esc(d.id)}">${icon('Gamepad2')}<span>${esc(title(d))}</span></button>`))+
    group('Apps',companions.map(app=>link(appLink(app),icon('DualScreen')+esc(app.name))))+
    group('Sources',publishers.map(s=>link(s.url,icon('Library')+esc(s.name))))+
    group('Community',news.map(a=>link(a.url,icon(videoPreview(a.url)?'Play':'Newspaper')+'<span>'+esc(a.title)+'</span>','feed-result')))+
    `<button data-all>${icon('Search')}<span>Search all devices for “${esc(q)}”</span></button>`
}
const desktop=mountDesktop({items:navItems,search:desktopSearch,onOpen:detail,createApp,read,save})
const newsTopics=['All','Dual Screen','Announcements','Features','Reviews','Guides','Community']
const appTypes=['All','Games','Companion','Launcher','Emulator','Utility','App']
const appSorts=[['featured','Featured first'],['recent','Newest listings'],['name','Name A–Z']]
// Preserve regular link behavior for modified clicks and the browser context menu.
document.addEventListener('click',e=>{
  const link=e.target.closest('[data-app="community"] a.feed-entry, a.feed-result')
  if(!link||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
  const url=safeUrl(link.href)
  if(!url)return
  e.preventDefault()
  const item=articles().find(a=>a.url===url)
  desktop.open(viewerId(url)).visit({
    url,title:item?.title||link.querySelector('h3,span')?.textContent||url,
    summary:item?.summary||link.querySelector('p')?.textContent||'',
    publisher:item?sourcesById(item.source)?.name:link.querySelector('small')?.textContent.split(' · ')[0],
    date:item?.date
  })
})
function createApp(id,pane,state={},setWindowName,sizeToContent){
  if(id==='fun')return createFunZone(pane,{read,save,play:game=>game==='bamweb'?desktop.open('bamweb'):desktop.open('game').visit(game)})
  if(id==='bamweb')return createBamLauncher(pane,()=>desktop.open('game').visit('bamweb'))
  if(id==='game')return createGamePlayer(pane,state,setWindowName,sizeToContent)
  if(id==='reader'||id==='player')return createViewer(id,pane,state,{
    close:()=>desktop.close(id),local
  })
  if(id==='contact')return contactPage(pane,{hero,icon})
  if(id==='search')return createFinder(pane,{
    groups:groupOptions,home:consoles,accessoryFilters:()=>accessoryGroups(accessories,groupOptions),option,link,esc,publishers:()=>sources,
    count:state=>{
      const home=consoles()
      return {handhelds:catalog.filter(catalogFilter(state,searchable,matches)),consoles:home.filter(catalogFilter(state,homeText,homeMatches)),
        accessories:accessories.filter(catalogFilter(state,accessoryText,accessoryMatches)),catalog,home,allAccessories:accessories}
    },
    show:(state,target)=>desktop.open(target).search(state)
  },state)
  if(['handhelds','saved','consoles','accessories'].includes(id))return createCatalog(pane,id,state)
  const query=typeof state.query==='string'?state.query:''
  if(id==='community'){
    topic=newsTopics.includes(state.topic)?state.topic:'All'
    newsQuery=query
    newsSource=validNewsSource(state.source)?state.source:''
  }
  if(id==='dual'){
    appType=appTypes.includes(state.type)?state.type:'All'
    appQuery=query
    appSort=appSorts.some(([key])=>key===state.sort)?state.sort:'featured'
    appSource=typeof state.source==='string'&&Object.hasOwn(catalogs,state.source)?state.source:''
    showHardware=state.hardware===true
  }
  if(id==='sources'&&['Shopping','Publishers'].includes(state.tab))sourceTab=state.tab
  const snapshot={
    community:()=>({topic,query:newsQuery,source:newsSource}),
    dual:()=>({type:appType,query:appQuery,sort:appSort,source:appSource,hardware:showHardware}),
    sources:()=>({tab:sourceTab}),
    info:()=>infoSettings(pane,state)
  }[id]
  const draw={community,dual,sources:sourcePage,info:infoPage}[id]
  const render=()=>{
    const field=pane.querySelector('.directory-search input:focus')
    const start=field?.selectionStart,end=field?.selectionEnd
    const ready=draw(pane,state)
    if(field){
      const next=pane.querySelector('.directory-search input')
      next?.focus({preventScroll:true})
      next?.setSelectionRange(start,end)
    }
    return ready
  }
  return {render,refresh:render,snapshot,ready:render()}
}
async function editInfo(key){
  const topic=topics.find(t=>t.key===key)
  if(!topic||!session)return
  const text=changes[key]??topic.text??await defaultAbout
  if(text==null)return toast('Could not load about.txt. Reload the site and try again.')
  if(!session)return
  const hint=key==='about'?'Formatting and links appear as plain text.':
    'Use ## Heading on its own line and [label](https://example.com) for links.'+
    (key==='assetSources'?' Repository and product image lists are added automatically.':'')
  dialog(`<form class="pad about-info" id="info-form" data-key="${key}">
    <h2 id="dialogTitle" class="sr-only">Edit ${topic.name}</h2>
    <textarea name="text" aria-label="${topic.name} text" maxlength="20000" autofocus></textarea>
    <p class="hint">This text will be public. ${hint}</p>
    <div class="row end">${button('close','Cancel','btn')}<button class="btn primary">Publish changes</button></div>
  </form>`,'info-edit',null,topic.name)
  const field=$('#info-form textarea')
  field.value=text
  field.focus()
}
const infoVersions=new WeakMap()
function infoSettings(main,fallback){
  const selected=main.querySelector('[aria-pressed=true]')?.dataset.topic
  return selected==null?fallback:{selected,expanded:Array.from(main.querySelectorAll('details'),el=>el.open)}
}
async function infoPage(main,state){
  const [fallback,credits,homeCredits]=await Promise.all([defaultAbout,creditsData,fetch(asset('assets/home-photos.json?v=5')).then(r=>r.json()).catch(()=>[])])
  const texts=topics.map(t=>changes[t.key]??t.text??fallback??'Could not load the About text. Reload the site and try again.')
  const version=JSON.stringify([Boolean(session),texts,gaft.checked])
  if(infoVersions.get(main)===version&&main.querySelector('.manual'))return
  const {selected,expanded}=infoSettings(main,state)
  main.innerHTML=`<div class="manual">
    <nav aria-label="Info contents"><strong>Contents</strong>${topics.map(({name,glyph},i)=>
      `<button data-topic="${i}">${icon(glyph)}${name}</button>`).join('')}</nav>
    ${topics.map(({key,name},i)=>`<article><h1>${name}</h1>
      ${session?button('edit-info:'+key,icon('Pencil',16)+'Edit '+name,'btn primary'):''}
      ${key==='about'?`<pre>${esc(texts[i])}</pre>
        <a class="btn" download="about.txt">${icon('Download',16)}Download</a>`:infoMarkup(texts[i],esc,link)}
      ${key==='assetSources'?`
      <details><summary>App projects and guides ${icon('ChevronDown',16)}</summary>
        ${Object.entries(catalogs).map(([id,c])=>link(catalogLink(id),c.name,'text')).join('')}
        ${apps.map(app=>link(appLink(app),esc(app.name)+icon('ArrowUpRight',16),'text')).join('')}
      </details>
      <details><summary>Original product images ${icon('ChevronDown',16)}</summary>
        ${consoles().filter(d=>d.id.startsWith('home-')).map(d=>link(homeCredits.find(row=>row.id===d.id)?.source||d.url,esc(title(d))+icon('ArrowUpRight',16),'text')).join('')}
        ${accessories.map(d=>link(d.url,esc(title(d))+icon('ArrowUpRight',16),'text')).join('')}
        ${base.filter(d=>credits[d.id]).map(d=>link(credits[d.id],esc(title(d))+icon('ArrowUpRight',16),'text')).join('')}
      </details>`:''}
    </article>`).join('')}</div>`
  infoVersions.set(main,version)
  main.querySelector('a[download]').href='data:text/plain;charset=utf-8,'+encodeURIComponent(texts[0])
  const buttons=main.querySelectorAll('[data-topic]')
  function show(topic){
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.topic===topic)))
    main.querySelectorAll('article').forEach((article,i)=>article.hidden=String(i)!==topic)
  }
  buttons.forEach(b=>b.onclick=()=>show(b.dataset.topic))
  show(topics.some((_,i)=>String(i)===selected)?selected:'0')
  main.querySelectorAll('details').forEach((el,i)=>el.open=expanded?.[i]===true)
}
function header(){
  if(admin)$('#account').innerHTML=session?button('logout','Sign out','text'):''
  document.documentElement.dataset.theme=theme
  $('.saved b').textContent=savedCount()
  $('.tools').innerHTML=button('theme',icon(theme==='dark'?'Sun':'Moon',20),'square','Use '+(theme==='dark'?'light':'dark')+' theme')
}
function hero(name,subtitle,query=null,kind='handhelds',showShortcut=true){
  const search=query!==null
  return `<section class="hero ${search?'':'short'}"><div class="wrap"><h1>${name}</h1><p${search?' class="sr-only"':''}>${subtitle}</p>
  ${search?`<div class="search" role="search">${icon('Search',21)}<input class="catalog-search" aria-label="Search ${kind}" autocomplete="off" placeholder="Search ${kind}, brands, or ${kind==='accessories'?'platforms':'chipsets'}…" value="${esc(query)}">${button('clear-search',icon('X'),'square','Clear search')}${showShortcut?'<kbd>/</kbd>':''}
    ${button('advanced-search',icon('SlidersHorizontal',19),'square advanced-search','Advanced search')}</div>`:''}</div></section>`
}
const views=frontViews({...photos,...homeMasks},path=>asset(path.startsWith('assets/devices/home-')?homeAsset(path):path))
const maskedHome=d=>homePhoto(d)&&homeMasks[d.id]&&!d.form.startsWith('Dock')
function photo(d,detail=false){
  if(d.accessory){
    const src=d.thumbnail?asset('assets/devices/'+d.thumbnail):safeUrl(d.shopping.find(o=>o.firstParty)?.images?.[0]||d.image)
    return src?`<img class="device accessory-photo" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="${esc(title(d))}" src="${esc(src)}">`:
      `<div class="device placeholder">${sprite('Gamepad2')}</div>`
  }
  if(homePhoto(d)&&((detail&&!d.retro)||!maskedHome(d)))return `<img class="device home-photo" alt="${esc(title(d))}" src="${esc(homePhoto(d))}">`
  if(safeUrl(d.image))return `<img class="device custom-photo" referrerpolicy="no-referrer" alt="${esc(title(d))}" src="${esc(d.image)}">`
  return views[d.id]?.render(esc(title(d)))??`<div class="device placeholder" role="img" aria-label="${esc(title(d))}">${sprite(d.home?'Gamepad2':'SplitControllers')}</div>`
}
const badge=d=>`<span class="badge ${d.stock.split(' ')[0].toLowerCase()}">${d.stock}</span>`
const stars=d=>d.count?`<span class="stars" title="${d.count} published rating${d.count===1?'':'s'} out of 10">${icon('Star',15)}${d.score.toFixed(1)}</span>`:''
function mark(id,selection){
  const active=saved.has(bookmarkKey(id,selection))
  const label=active?'Unsave ':'Save '
  const suffix=selection?.variant?' · '+(selection.label||selection.description):''
  return button('save:'+id,icon(active?'BookmarkFilled':'Bookmark',17),'mark square '+(active?'selected':''),label+title(get(id))+suffix,`aria-pressed="${active}"`)
}
const compareBtn=id=>button('compare:'+id,icon(compare.includes(id)?'Check':'Plus',16)+(compare.includes(id)?'Added':'Compare'),'compare btn '+(compare.includes(id)?'selected':''),'',`aria-pressed="${compare.includes(id)}"`)
const artwork=cardArtwork(views)
const artStyle=d=>d.accessory?'data-accessory-photo':`data-photo="${esc(d.id)}" style="${d.photoSource&&!d.image?'background:white':artwork(d.id,homePhoto(d)||safeUrl(d.image))}"`
const stockSymbols=new Map([
  ['In stock',  ['Cart','available','In Stock']],
  ['Backorder', ['Clock3','waiting','Backorder']],
  ['Pre-order', ['CalendarDays','advance','Pre-order']],
  ['Sold out',  ['StockUnavailable','unavailable','Sold Out']],
  ['Announced', ['Bell','announced','Announced']],
  ['Check store',['CircleHelp','unknown','Check Store']]
])

function stockIcon(d){
  const [symbol,tone,label]=stockSymbols.get(d.stock)??['CircleHelp','unknown',d.stock||'Check Store']
  return `<button type="button" class="stock-icon ${tone}" aria-label="${esc(label)}">
    ${icon(symbol,18)}<span aria-hidden="true">${esc(label)}</span>
  </button>`
}

// Touch screens have no persistent hover. A tap pins the label until the
// next tap, and Escape dismisses it without changing keyboard focus.
document.addEventListener('click',event=>{
  const target=event.target.closest('.stock-icon')
  const pinned=document.querySelector('.stock-icon.pinned')
  pinned?.classList.remove('pinned')
  if(!target)return
  target.classList.toggle('dismissed',target===pinned)
  if(target!==pinned && event.pointerType!=='mouse')target.classList.add('pinned')
})
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return
  document.querySelectorAll('.stock-icon:is(:focus,:hover,.pinned)').forEach(el=>{
    el.classList.remove('pinned')
    el.classList.add('dismissed')
  })
})
for(const type of ['focusin','pointerover']){
  document.addEventListener(type,event=>{
    const el=event.target.closest('.stock-icon')
    if(el&&!el.contains(event.relatedTarget))el.classList.remove('dismissed')
  })
}
document.addEventListener('focusout',event=>event.target.closest('.stock-icon')?.classList.remove('pinned'))

function dropLabel(offer,compact=false){
  if(!offer?.drop||offer.stale||offer.stock!=='In stock')return ''
  const {median,percent}=offer.drop
  const amount=percent?percent+'%':'&lt;1%'
  const note=(offer.variant?'Configuration price':'Starting price')+' below the median of in-stock checks at '+offer.name+' over the prior 30 days ('+price(median/100)+')'
  return `<span class="drop-label" title="${esc(note)}">${icon('ChevronDown',14)}${amount} lower${compact?'':' · '+price(median/100)+' median (30d)'}</span>`
}
function modelPhoto(d){
  return photo(d)+'<small class="model-photo">Model photo</small>'
}
// Leave the local artwork visible until the publisher delivers a usable image.
// Avoid re-requesting a failed URL on every keystroke in the feed search.
const failedPreviews=new Map()
function previewFailed(img){
  failedPreviews.set(img.src,Date.now()+300000)
  const backup=img.dataset.backup
  if(!backup||failedPreviews.get(backup)>Date.now())return img.remove()
  delete img.dataset.backup
  img.src=backup
}
document.addEventListener('load',e=>{
  const img=e.target
  if(!img.matches?.('.article-preview img,.video-preview img'))return
  if(img.naturalWidth<48||img.naturalHeight<24)return previewFailed(img)
  img.classList.add('ready')
},true)
document.addEventListener('error',e=>{
  const img=e.target
  if(img.matches?.('.video-preview img,.article-preview img'))return previewFailed(img)
  if(img.matches?.('.accessory-photo')){
    img.outerHTML=`<div class="device placeholder" role="img" aria-label="${esc(img.alt)}">${sprite('Gamepad2')}</div>`
    return
  }
  if(!img.matches?.('img.saved-thumb'))return
  const d=get(img.dataset.model)
  if(d)img.outerHTML=modelPhoto(d)
},true)
function card(d){
  const src=savedThumbnail(d)
  const thumbnail=src?`<img class="saved-thumb" data-model="${esc(d.id)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="${esc(title(d)+' · '+d.savedOffer.description)}" src="${esc(src)}">`:
    d.bookmark?.variant?modelPhoto(d):photo(d)
  const artwork=src?{id:d.bookmarkKey,image:src,accessory:d.accessory}:d
  const frame=maskedHome(artwork)?{id:d.id}:artwork
  const listed=d.shopping[0]?.snapshot?d.shopping[0]:null
  return `<article class="card${d.home?' home-card':d.accessory?' accessory-card':''}" ${d.bookmarkKey?`data-bookmark="${esc(d.bookmarkKey)}"`: ''}>
    <div class="art${homeArt(frame)}" ${artStyle(frame)}>${d.stock==='Untracked'?'':stockIcon(d)}${mark(d.id,d.bookmark)}${thumbnail}</div>
    <div class="body">
      <div class="heading">${button((d.home?'console:':'open:')+d.id,esc(title(d)),'device-link')}${stars(d)}</div>
      ${d.accessory?`<div class="specs"><span>${icon('Gamepad2',16)}${esc(d.form)}</span></div>
      <div class="compatibility">${esc(d.platforms.join(' \u00b7 '))}</div>`:
      d.home?`<div class="specs"><span>${icon('Monitor',16)}${esc(d.form)}</span><i></i>${esc(d.os)}</div>
      <div class="home-chip">${listed?esc(listed.configuration+' · '+listed.name):esc(d.chip)+' · '+d.reviews.length+' links'}</div>
      ${listed?.stale?`<small>Last listed ${price(listed.price)} · ${date(listed.checked)}</small>`:''}`:
      `<div class="specs"><span>${icon('Monitor',16)}${d.screen.length?d.screen[0]+'″ '+(d.panel==='Unknown'?'':esc(d.panel)):'Display TBD'}</span><i></i><span>${icon(d.os==='Windows'?'Laptop':'Smartphone',15)}${d.os}</span>${d.screen.length>1?`<i></i><span>${icon('DualScreen',15)}Dual</span>`:''}</div>`}
      ${d.savedOffer?`<div class="saved-config"><strong>${esc(d.savedOffer.description)}</strong><br>${d.savedOffer.missing?'Listing unavailable':esc(d.stock)}</div>`:''}
      ${d.home||d.accessory?'':`<div class="list-details">${esc(d.chip)} · ${d.form} · ${d.reviews.length} links</div>`}
      <div class="price"><span>${(d.home||d.accessory)&&d.price==null?'<strong title="Price unavailable" aria-label="Price unavailable">$---</strong>':`<strong>${price(d.price)}</strong>`}${dropLabel(d.savedOffer||d.shopping[0],true)}</span>${compareBtn(d.id)}</div>
    </div>
  </article>`
}
const primaryBrands=['Anbernic','AYN','Retroid','Miyoo','TrimUI','Powkiddy']
const groupOptions={
  Brand:unique(['Anbernic','AYN','Retroid','Miyoo','TrimUI','Powkiddy',...devices.map(d=>d.brand)]),
  Availability:['Announced','In stock','Pre-order','Backorder','Sold out','Check store'],
  'Form factor':['Horizontal','Vertical','Clamshell','Slider','Rotating','Unknown'],
  'Operating system':['Android','Linux','SteamOS','Windows','Other','Unknown'],
  'Screen layout':['Single screen','Dual screen'],
  'Display type':unique([...base.map(d=>d.panel),'Unknown']).sort(),
  'Screen size':['Under 3.5″','3.5″ to 4.4″','4.5″ to 5.4″','5.5″ to 6.4″','6.5″ or more'],
  'Review score':['9 and up','8 and up','7 and up','Any score','Unscored'],
  'Chipset':unique(devices.map(d=>d.chip)).sort()
}
const groupKey={Brand:'brand',Availability:'stock','Form factor':'form','Operating system':'os','Display type':'panel',Chipset:'chip'}
function matches(d,g,v){
  if(groupKey[g])return d[groupKey[g]]===v
  if(g==='Screen layout')return d.screen.length===({'Single screen':1,'Dual screen':2})[v]
  if(!Object.hasOwn(groupOptions,g)||!d.screen.length&&['Screen layout','Screen size'].includes(g))return false
  if(g==='Review score')return v==='Unscored'?!d.count:d.count>0 && (v==='Any score'||d.score>=+v[0])
  return groupOptions[g][[3.5,4.5,5.5,6.5,Infinity].findIndex(n=>d.screen[0]<n)]===v
}
const searchable=d=>[title(d),d.chip,d.os,d.panel,d.form,d.screen.length===2?'dual screen':''].join(' ')
function empty(message,sub,btn=''){return `<div class="empty">${icon('Gamepad2',40)}<h2>${message}</h2><p>${sub}</p>${btn}</div>`}

// Catalog windows share tiles and product dialogs, but keep independent controls.
function createCatalog(main,page,state){
  const home=page==='consoles',favorites=page==='saved',gear=page==='accessories'
  const ceiling=home||favorites?1500:600
  const viewKey=gear?'accessoryView':home?'homeView':'view'
  const noun=gear?'accessory':home?'home device':favorites?'saved item':'handheld'
  const plural=gear?'accessories':noun+'s'
  const match=(d,g,v)=>d.accessory?accessoryMatches(d,g,v):d.home?homeMatches(d,g,v):matches(d,g,v)
  function groups(){
    if(gear)return accessoryGroups(accessories,groupOptions)
    if(home)return homeGroups(homeDevices,groupOptions)
    if(!favorites)return groupOptions
    const options={...groupOptions}
    for(const group of [homeGroups(homeDevices,groupOptions),accessoryGroups(accessories,groupOptions)]){
      for(const [label,values] of Object.entries(group)){
        options[label]=unique([...(options[label]||[]),...values])
      }
    }
    return options
  }
  const sorts=['Featured',home?'Newest release':'New arrivals','Top rated','Most reviewed','Price low to high','Price high to low','Name A–Z']
  let {query,sort,view,filters,range,expanded}=catalogSettings(state,groups(),sorts,ceiling,read(viewKey,'grid'))
  const expandedGroups=()=>Array.from(main.querySelectorAll('aside details'),el=>el.open)
  function restoreGroups(open){
    main.querySelectorAll('aside details').forEach((el,i)=>{
      if(typeof open?.[i]==='boolean')el.open=open[i]
    })
  }
  const $=s=>main.querySelector(s)
  let savedRows
  function rows(){
    if(!favorites)return gear?accessories:home?homeDevices:catalog
    return savedRows??=savedTiles([...catalog,...accessories],saved,homeDevices)
  }
  function filterItems(){
    const include=catalogFilter({query,range,filters,ceiling},d=>(d.accessory?accessoryText(d):d.home?homeText(d):searchable(d))+' '+(d.savedOffer?.description||''),match)
    return rows().filter(include).sort((a,b)=>({
      'Newest release':(b.year||0)-(a.year||0),
      'New arrivals':Number(b.id.startsWith('auto-'))-Number(a.id.startsWith('auto-'))||((b.firstSeen||b.checked||'').localeCompare(a.firstSeen||a.checked||'')),
      'Price low to high':(a.price??Infinity)-(b.price??Infinity),
      'Price high to low':(b.price??0)-(a.price??0),
      'Top rated':(b.score??-1)-(a.score??-1)||b.count-a.count,
      'Most reviewed':b.reviews.length-a.reviews.length,
      'Name A–Z':title(a).localeCompare(title(b))
    })[sort]||0)
  }
  const filterCount=()=>Object.values(filters).flat().length+Number(range[0]!==0||range[1]!==ceiling)
  function checks(group,values){
    return `<div class="checklist">${values.map((val,i)=>`<label ${group==='Brand'&&i>=6&&!expanded?'hidden':''}><input type="checkbox" data-filter="${group}" value="${esc(val)}" ${filters[group]?.includes(val)?'checked':''}>${icon('Check',16)}<span>${esc(val)}</span><small>${rows().filter(d=>match(d,group,val)).length}</small></label>`).join('')}</div>`
  }
  function filterPanel(){
    const section=(label,html,open)=>`<details ${open?'open':''}><summary>${label}${icon('ChevronDown',16)}</summary>${html}</details>`
    return `<div class="filter-title">${icon('SlidersHorizontal',19)}<h2>Filters</h2>${button('reset','Reset all','text')}${button('close-filter',icon('X'),'mobile square','Close filters')}</div>
    ${section('Price range',`<div class="range"><div></div>${range.map((v,i)=>`<input type="range" aria-label="${i?'Maximum':'Minimum'} price" min="0" max="${ceiling}" step="5" value="${v}" data-index="${i}">`).join('')}</div><div class="range-labels"></div>`,true)}
    ${Object.entries(groups()).map(([g,a],i)=>section(g,checks(g,a)+(g==='Brand'&&a.length>6?button('expand',(expanded?'Show less':'Show all brands')+icon(expanded?'ChevronUp':'ChevronDown',14),'text more'):'') ,i<3||filters[g]?.length)).join('')}
    ${button('close-filter','Show results','btn primary mobile done')}`
  }
  function rangeDisplay(){
    const r=$('.range')
    if(!r)return
    r.style.setProperty('--min',range[0]*100/ceiling+'%')
    r.style.setProperty('--max',range[1]*100/ceiling+'%')
    $('.range-labels').innerHTML=`<span>$${range[0]}</span><span>$${range[1]}${range[1]===ceiling?'+':''}</span>`
  }
  function renderCatalog(){
    savedRows=null
    const name=gear?'Accessory Explorinator':home?'Console Explorinator':favorites?'Saved Devices':handheldsTitle
    const subtitle=gear?'Controllers, phone mounts and accessories for mobile gaming and emulation.':home?'Mini PCs, living-room consoles and dockable PCs.':favorites?'Your shortlist, saved on this browser.':'Discover, compare, and track retro gaming handhelds.'
    const kind=gear?'accessories':home?'home consoles':favorites?'saved devices':'handhelds'
    main.innerHTML=hero(name,subtitle,query,kind,!home)+`
    <div class="wrap layout"><div class="shade" data-action="close-filter"></div><aside aria-label="Filters">${filterPanel()}</aside>
    <section class="results"><div class="bar"><h2 aria-live="polite" data-count></h2>${button('filters',icon('SlidersHorizontal')+'Filters','mobile btn')}
    <div class="right">${favorites||gear||!session?'':button('catalog-changes'+(home?':home':''),icon('Pencil',16),'square manage-btn','Catalog changes')+button(home?'new-device:home':'new-device',icon('Plus',17)+'<span>Add '+(home?'console':'handheld')+'</span>','btn primary add-device',home?'Add console':'Add handheld')}<label class="sort">${icon('ArrowUpDown',16)}<select class="catalog-sort" aria-label="Sort ${kind}">${sorts.map(s=>option(s,s,sort)).join('')}</select>${icon('ChevronDown',15)}</label>
    <div class="modes">${button('grid',icon('LayoutGrid',18),'square','Grid view')}${button('list',icon('List',19),'square','List view')}</div></div></div>
    ${local&&page==='handhelds'&&location.protocol==='http:'?'<a class="text review-link" href="/thumbnails">'+icon('Search',16)+'Review thumbnails</a>':''}
    <div data-chips></div><div data-grid></div>${home?'<p class="hint home-note">US prices are checked every three hours. $--- means no current price is available. Price filters use current offers only.</p>':''}</section></div>`
    rangeDisplay()
    results()
  }
  function results(){
    if(!$('[data-grid]'))return
    const data=filterItems()
    $('[data-count]').innerHTML=`${data.length} ${data.length===1?noun:plural}`
    $('[data-grid]').className='cards '+view
    $('[data-grid]').innerHTML=data.map(card).join('')||(page==='saved'&&!savedCount()?empty('Your list is empty','Select the bookmark on any device to save it here.','<a class="btn" href="#handhelds">Browse handhelds</a>'):empty('No matching '+plural,'Try a different search or remove some filters.',button('reset','Clear search and filters','btn')))
    for(let mode of ['grid','list'])$('.modes [data-action="'+mode+'"]').setAttribute('aria-pressed',mode===view)
    $('[data-chips]').innerHTML=Object.entries(filters).flatMap(([g,vals])=>vals.map(v=>button('chip:'+g+':'+esc(v),esc(v)+icon('X',13),'chip','Remove '+v))).join('')
    $('.search').classList.toggle('filled',!!query)
    $('.done').textContent='Show '+data.length+' '+(data.length===1?noun:plural)
    $('[data-action="filters"]').innerHTML=icon('SlidersHorizontal',16)+' Filters'+(filterCount()?' ('+filterCount()+')':'')
  }
  function clear(){filters={};range=[0,ceiling];query='';expanded=false}
  main.addEventListener('input',e=>{
    const el=e.target
    if(el.matches('.catalog-search')){query=el.value;results()}
    if(el.type==='range'){
      const i=+el.dataset.index
      range[i]=i?Math.max(+el.value,range[0]+5):Math.min(+el.value,range[1]-5)
      el.value=range[i]; rangeDisplay();results()
    }
  })
  main.addEventListener('change',e=>{
    const el=e.target
    if(el.matches('.catalog-sort')){sort=el.value;results()}
    if(el.dataset.filter){
      const group=el.dataset.filter,values=filters[group]??=[]
      filters[group]=el.checked?[...values,el.value]:values.filter(x=>x!==el.value)
      results()
    }
  })
  main.addEventListener('click',e=>{
    const el=e.target.closest('[data-action]')
    if(!el||pending)return
    const [act,id]=el.dataset.action.split(':')
    switch(act){
      case 'grid':case 'list':view=act;save(viewKey,view);results();break
      case 'filters':document.body.classList.add('filter-open');$('.mobile.done').focus({preventScroll:true});break
      case 'close-filter':document.body.classList.remove('filter-open');break
      case 'reset':clear();renderCatalog();break
      case 'clear-search':query='';$('.catalog-search').value='';results();$('.catalog-search').focus();break
      case 'advanced-search':desktop.open('search').start(query,filters,!home&&range[1]===ceiling?[range[0],600]:range,gear?'accessories':home?'consoles':'all');break
      case 'chip':filters[id]=filters[id].filter(v=>v!==el.dataset.action.split(':').slice(2).join(':'));renderCatalog();break
      case 'expand':expanded=!expanded;$('aside').innerHTML=filterPanel();rangeDisplay();break
    }
  })
  function refresh(){
    savedRows=null
    results()
    if(document.body.classList.contains('filter-open')&&main.id==='main')return
    const open=expandedGroups()
    $('aside').innerHTML=filterPanel()
    restoreGroups(open)
    rangeDisplay()
  }
  renderCatalog()
  restoreGroups(state.open)
  return {
    render(){const open=expandedGroups();renderCatalog();restoreGroups(open)},refresh,
    snapshot:()=>({query,sort,view,filters,range,expanded,open:expandedGroups()}),
    reset(){clear();sort='Featured'},
    search(state){
      clear()
      query=state.query
      filters=state.filters
      range=[state.range[0],state.range[1]===(state.ceiling||600)?ceiling:state.range[1]]
      expanded=Boolean(filters.Brand)
      renderCatalog()
      main.scrollTop=0
      main.focus({preventScroll:true})
    }
  }
}

function tray(){
  $('#tray').innerHTML=compare.length?`<div class="tray"><strong>${compare.length} / 3</strong>${compare.map(id=>button('compare:'+id,photo(get(id))+icon('X',14),'mini','Remove '+title(get(id)))).join('')}
  ${button('clear-compare','Clear','text')}${button('show-compare','Compare '+icon('ArrowRight',16),'btn primary','',compare.length<2?'disabled title="Select at least two devices"':'')}</div>`:''
}
function dialog(html,view='',id=null,section=''){
  openId=id
  modal.dataset.view=view
  modal.className=view==='comparison'?'wide':view==='detail'||view==='console'?'properties':''
  const file=view==='info-edit'
  const accessory=view==='detail'&&get(id)?.accessory
  const caption=accessory?'Accessory properties':view==='console'?'Home console properties':file?'Info — Edit '+esc(section):view==='comparison'?'Comparison':view==='detail'?'Handheld properties':'Tinythumbs'
  modal.innerHTML=`<div class="titlebar">${sprite(accessory?'Gamepad2':view==='console'?'Monitor':file?'Newspaper':view==='comparison'?'Rows2':view==='detail'?'SplitControllers':'Gamepad2')}<strong>${caption}</strong>${button('close',icon('Close'),'square close','Close')}</div>`+html
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function ratingBreakdown(d){
  if(!d.count)return '<span class="muted">Unscored</span>'
  const rated=d.reviews.filter(r=>Number.isFinite(r.score))
  return `<div class="rating-info">${stars(d)}
    <button class="rated" type="button" data-action="rated:${esc(d.id)}" aria-expanded="false"
      aria-controls="scores-${esc(d.id)}" aria-label="${d.count} rated · ${esc(title(d))} sources">${d.count} rated ${icon('ChevronDown',13)}</button>
    <div class="score-links" id="scores-${esc(d.id)}" hidden>
      ${rated.map(r=>link(r.url,`<span>${esc(r.publisher||sourcesById(r.source)?.name)}</span><b>${r.score}/10</b>${icon('ArrowUpRight',13)}`)).join('')}
      <small>Scores converted to a 10-point scale · ${d.score.toFixed(1)}/10 average</small>
    </div></div>`
}
function toggleScores(el){
  const panel=document.getElementById(el.getAttribute('aria-controls'))
  panel.hidden=!panel.hidden
  el.setAttribute('aria-expanded',String(!panel.hidden))
}
const metrics={overall:'Overall',gpu:'GPU',cpu:'CPU',single:'Single-core',multi:'Multi-core',wild:'3DMark'}
const descriptions={
  overall:'Tinythumbs index · 50% CPU, 50% GPU',
  gpu:'Geekbench 6 Vulkan · GPU compute',
  wild:'3DMark Wild Life Extreme · GPU graphics',
  cpu:'Geekbench 6 · Combined CPU',
  single:'Geekbench 6 CPU · Single-core',
  multi:'Geekbench 6 CPU · Multi-core'
}
const points=value=>value.toLocaleString('en-US')
function benchmarkLinks(run){
  const source=(url,text)=>link(url,esc(text)+icon('ArrowUpRight',12),'text')
  const sources=[]
  if(metric==='overall'){
    if(run.url)sources.push(source(run.url,'CPU '+points(run.cpu)+' · '+run.device))
    if(run.gpuUrl)sources.push(source(run.gpuUrl,'GPU '+points(run.gpu)+' · '+run.gpuDevice))
  }else if(metric==='wild'){
    if(run.wild)sources.push(source(run.openUrl,'InnoReviews · '+run.openDate))
  }else if(metric==='gpu'){
    if(run.gpuUrl)sources.push(source(run.gpuUrl,run.gpuName+' · '+run.gpuDevice))
  }else if(run.url){
    sources.push(source(run.url,'Tested on '+run.device))
  }
  if(run.url&&run.url===run.openUrl&&metric!=='gpu'&&metric!=='wild')sources.push(`<span>${esc(run.openDate)}</span>`)
  if(run.note&&metric!=='gpu'&&metric!=='wild')sources.push(`<span>${esc(run.note)}</span>`)
  return sources.length?`<div class="bench-source">${sources.join('')}</div>`:''
}
let metric='overall'
function benchmarkChart(items){
  const runs=items.flatMap(d=>benchmarks(d.chip,current.benchmarks).map(run=>({...run,model:title(d)})))
  const hasWild=runs.some(r=>r.wild)
  if(metric==='wild'&&!hasWild)metric='overall'
  const choices=Object.entries(metrics).filter(([id])=>id!=='wild'||hasWild)
  const max=Math.max(0,...runs.map(run=>run[metric]||0))
  const notes={
    overall:'Overall gives equal weight to CPU and Vulkan GPU scores, using their geometric mean relative to the Snapdragon 865 (1,000 points). Both tests are required.',
    gpu:'Vulkan measures GPU compute performance. Game frame rates also depend on drivers, cooling and emulator support.',
    wild:'Wild Life Extreme measures graphics performance on a separate scale. Only Geekbench 6 Vulkan counts toward Overall.',
    cpu:'CPU is the geometric mean of the single-core and multi-core results.',
    single:'Single-core measures the performance of one CPU core.',
    multi:'Multi-core measures performance across CPU cores working together.'
  }
  return `<div class="bench-head"><div><h3 id="chip-title">Chipset benchmarks</h3>
    <span>${descriptions[metric]}</span></div>
    <div class="bench-controls" role="group" aria-label="Benchmark metric">${choices.map(([id,label])=>button('metric:'+id,label,'','',`aria-pressed="${metric===id}"`)).join('')}</div></div>
    <div class="bench-chart" aria-live="polite">${runs.map(run=>{
      const name=esc(run.model)+' · '+esc(run.name)
      const score=run[metric]
      const missing=metric==='wild'?'No 3DMark result':(metric==='overall'||metric==='gpu')&&run.cpu?'No Vulkan result':run.gpu?'No CPU result':'No verified result'
      if(!score)return `<div class="bench-row"><div class="bench-label"><span>${name}</span><small>${missing}</small></div>${benchmarkLinks(run)}${run.wild&&!run.gpu?button('metric:wild','See 3DMark GPU result','text'):''}</div>`
      return `<div class="bench-row"><div class="bench-label"><span><b>${esc(run.model)}</b> · ${esc(run.name)}</span>
        <strong>${points(score)}</strong></div>
        <div class="bench-track" role="img" aria-label="${name} · ${metrics[metric]} ${score} points"><i style="width:${100*score/max}%"></i></div>
        ${benchmarkLinks(run)}</div>`
    }).join('')}</div>
    <p class="bench-note">${notes[metric]} ${max?'Higher is better. Bars scale to the highest result shown.':runs.some(r=>r.cpu)?'Choose CPU to compare available results.':runs.some(r=>r.gpu)?'Choose GPU to compare available results.':'No verified Geekbench 6 runs for these chips yet.'}
    ${runs.some(r=>metric==='wild'?r.wild:r.openUrl&&r.url===r.openUrl&&metric!=='gpu')?link('https://creativecommons.org/licenses/by/4.0/','InnoReviews · CC BY 4.0','text'):''}</p>`
}
function comparison(){
  const items=compare.map(compared)
  const home=items.some(d=>d.home),gear=items.some(d=>d.accessory)
  const hardware=items.filter(d=>!d.accessory)
  const row=(heading,fn)=>`<tr><th scope="row">${heading}</th>${items.map(d=>`<td>${fn(d)}</td>`).join('')}</tr>`
  const deviceRow=(heading,fn)=>hardware.length?row(heading,d=>d.accessory?'-':fn(d)):''
  dialog(`<div class="pad"><h2 id="dialogTitle">Compare ${!hardware.length?'accessories':home||gear?'devices':'handhelds'}</h2><div class="scroller"><table><thead><tr><th></th>${items.map(d=>`<th>${photo(d)}${button((d.home?'console:':'open:')+d.id,esc(title(d)),'text')}</th>`).join('')}</tr></thead><tbody>
  ${row('Price',d=>d.stock==='Untracked'?'Untracked':consolePrice(d.price))}
  ${items.some(d=>d.launchPrice)?row('US launch',d=>d.launchPrice?d.year+' · '+price(d.launchPrice):'—'):''}${row('Availability',badge)}${row('Rating',ratingBreakdown)}
  ${gear?row('Compatible with',d=>d.accessory?esc(d.platforms.join(', ')):'-')+row('Connection',d=>d.accessory?esc(d.connections.join(', ')):'-'):''}
  ${deviceRow('Screen',d=>d.home?esc(d.layout):display(d)+' '+d.panel)}${deviceRow('OS',d=>esc(d.os))}${row(gear?'Type':'Form',d=>esc(d.form))}${deviceRow('Chipset<br>'+button('chart','Benchmarks'+icon('ChevronDown',14),'text'),d=>esc(d.chip))}
  ${home?row('Graphics',d=>esc(d.gpu||homeDevice(d.id)?.gpu||'—')):''}
  ${row('Store',d=>d.shopping.length?link(d.shopping[0].url,esc(d.shopping[0].name)+icon('ArrowUpRight',14),'text'):d.managed?'—':link(d.url,storeName(d)+icon('ArrowUpRight',14),'text'))}</tbody></table></div>
  ${hardware.length?`<section class="bench" tabindex="-1" aria-labelledby="chip-title">${benchmarkChart(hardware)}</section>`:''}</div>`,'comparison')
}
function accessoryThumb(o){
  const src=safeUrl(o.image)
  return `<span class="accessory-thumb" aria-hidden="true">${icon('Cart',24)}${src?
    `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</span>`
}
function storeOffers(rows,accessory=false){
  return rows.length?`<div class="shop-list">${rows.map(o=>{
    const name=`<strong>${esc(o.name)}${accessory?' '+icon('ArrowUpRight',14):''}</strong>${o.snapshot&&o.configuration?'<small>'+esc(o.configuration)+'</small>':''}<small>${o.stale?'Last known':o.snapshot?'Listed':'Checked'} · ${date(o.checked)}</small>${dropLabel(o)}`
    const status=`<span class="shop-stock">${icon(stockSymbols.get(o.stale?'Check store':o.stock)?.[0]||'CircleHelp',15)}${o.stale?'Check store':esc(o.stock)}</span>${consolePrice(o.price)}`
    if(accessory)return `<div class="shop-offer">${accessoryThumb(o)}${link(o.url,name,'accessory-link')}${status}
      ${button('accessory-history','History','btn','Price history for '+o.name,`data-product="${esc(o.url)}"`)}</div>`
    return link(o.url,`<span>${name}</span>${status}<span class="shop-visit">View ${icon('ArrowUpRight',14)}</span>`,'shop-offer')
  }).join('')}</div>`:''
}
function storePanel(d,selection){
  if(!d.shopping.length){
    if(!d.home&&!d.accessory)return '<p class="hint">No listings for this handheld at your selected stores.</p>'
    const note=d.stock==='Untracked'?'No live prices from your selected stores. Launch prices are for reference only.':
      d.status==='Store disabled'?'The manufacturer is disabled in your shopping sources.':'No current listings from your selected stores.'
    return `<h4>Manufacturer</h4><div class="shop-list">${link(d.url,
      '<strong>'+esc(d.brand)+'</strong><span>Product page '+icon('ArrowUpRight',14)+'</span>','shop-search')}</div>
      <p class="hint">${note}</p>`
  }
  const offers=d.shopping.map(o=>selection?.variant&&o.url===selection.store?
    {...o,...selection,name:selection.description}:o)
  return listingGroups(offers).map(([label,rows])=>`<h4>${label}</h4>${storeOffers(rows)}`).join('')+
    '<p class="hint">'+(selection?.variant?'Selected configuration at '+esc(selection.name)+' and starting prices elsewhere. ':'Starting prices. ')+'USD before tax and shipping.</p>'
}
const accessoryStores=d=>d.shopping.filter(o=>o.firstParty&&o.url===d.url&&o.accessories?.length)
const shopTabs={stores:'Stores',variants:'Variants',accessories:'Accessories',ebay:'eBay',history:'Price history'}
const archives=new Map()
let priceSeed,historyStore='',historyDays=0,historyProduct=''
async function loadHistory(d){
  if(!current.shopping){
    priceSeed??=fetch(asset('data/price-seed.json')).then(r=>r.json()).catch(()=>{priceSeed=null;return null})
    const seed=await priceSeed
    return {record:seed?.[d.id],failed:!seed}
  }
  const path=historyFile(d)
  const cached=archives.get(path)
  if(cached?.revision===current.updated)return cached.result
  const result=fetch(inventoryUrl(current.commit).replace('latest.json',path),{cache:'no-store',signal:AbortSignal.timeout(9000)})
    .then(async r=>{
      if(r.status===404)return {}
      if(!r.ok)throw Error()
      return {record:await r.json()}
    }).catch(()=>{archives.delete(path);return {failed:true}})
  archives.set(path,{revision:current.updated,result})
  return result
}
const stamp=time=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})
const money=cents=>cents==null?'—':price(cents/100)
function trendGraph(series){
  const points=series.flatMap(s=>s.points)
  const times=points.map(p=>p[0]),values=points.map(p=>p[1])
  const start=Math.min(...times),end=Math.max(...times)
  const low=Math.min(...values),high=Math.max(...values)
  const target=Math.max(100,(high-low)/4)
  const magnitude=10**Math.floor(Math.log10(target))
  const step=[1,2,2.5,5,10].find(n=>n*magnitude>=target)*magnitude
  const bottom=Math.max(0,Math.floor((low-step*.1)/step)*step)
  const top=Math.ceil((high+step*.1)/step)*step
  const x=t=>start===end?234:73+310*(t-start)/(end-start)
  const y=c=>146-128*(c-bottom)/(top-bottom)
  const label=t=>new Date(t).toLocaleString(undefined,end-start<86400000?
    {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}:{month:'short',day:'numeric',year:'numeric'})
  return `<div class="trend-plot"><svg viewBox="0 0 400 178" role="img" aria-label="USD price history by retailer. Hollow points indicate unavailable or advance orders.">
    ${Array.from({length:1+(top-bottom)/step},(_,i)=>{
      const n=bottom+i*step
      return `<text x="66" y="${y(n)+4}" text-anchor="end">${money(n)}</text><path d="M73 ${y(n)}H383" stroke="var(--line)" stroke-dasharray="3 3"/>`
    }).join('')}
    <text x="73" y="169">${label(start)}</text>${end!==start?`<text x="383" y="169" text-anchor="end">${label(end)}</text>`:''}
    ${series.map(s=>`<g style="color:var(--series${s.color})">${s.points.map(([t,c,status],i)=>{
      const prev=s.points[i-1],available=status==='In stock'
      const segment=prev&&t-prev[0]<=6*3600000?`<path d="M${x(prev[0])} ${y(prev[1])}H${x(t)}V${y(c)}" fill="none" stroke="currentColor" stroke-width="2" ${prev[2]==='In stock'?'':'stroke-dasharray="4 3"'}/>`:''
      return segment+`<circle cx="${x(t)}" cy="${y(c)}" r="3.5" stroke="currentColor" stroke-width="1.7" fill="${available?'currentColor':'var(--soft)'}"><title>${esc(s.name)} · ${stamp(t)} · ${money(c)} · ${esc(status)}</title></circle>`
    }).join('')}</g>`).join('')}
  </svg></div>`
}
async function historyRecords(d){
  const {record,failed}=await loadHistory(d)
  const records=[record,recordPrices(null,d,current.shopping||{})]
  if(local)records.push(recordPrices(read('history.'+d.id,null),d,localShopping))
  return {records,failed}
}
function historyChanges(series){
  return series.flatMap(s=>s.points.filter((p,i,a)=>!i||p[1]!==a[i-1][1]||p[2]!==a[i-1][2])
    .map(p=>[s,...p])).sort((a,b)=>b[1]-a[1])
}
async function historyPanel(panel,d){
  if(!panel.children.length)panel.innerHTML='<p class="hint">Loading price history…</p>'
  const {records,failed}=await historyRecords(d)
  if(!panel.isConnected||panel.dataset.source!=='history')return
  const products=accessoryStores(d).flatMap(o=>o.accessories)
  const variant=panel.selection?.variant?panel.selection:null
  const active=historyProduct==='variant'?variant:null
  const selected=active||products.find(a=>a.url===historyProduct)
  if(!selected)historyProduct=''
  const series=since=>priceSeries(d,records,inventoryStores(),disabledStores,since,active?'':historyProduct,active?.variant)
  const available=series(0)
  if(!available.some(s=>s.url===historyStore))historyStore=''
  const visible=series(historyDays?Date.now()-historyDays*86400000:0)
    .map(s=>({...s,color:available.findIndex(a=>a.url===s.url)%6})).filter(s=>!historyStore||historyStore===s.url)
  const total=visible.reduce((n,s)=>n+s.points.length,0)
  const changes=historyChanges(visible)
  const focus=panel.querySelector('select:focus')?.name
  panel.innerHTML=`${products.length||variant?`<div class="trend-filters"><select name="product" aria-label="Price history product">
      ${option('',(d.accessory?'Accessory':d.home?'Device':'Handheld')+' · '+title(d),historyProduct)}
      ${variant?option('variant',variant.description,historyProduct):''}
      <optgroup label="Accessories">${products.map(a=>option(a.url,a.name,historyProduct)).join('')}</optgroup>
    </select></div>`:''}
    <div class="trend-filters">
    ${selected?'':`<select name="store" aria-label="Price history retailer">${option('','All retailers',historyStore)}${available.map(s=>option(s.url,s.name,historyStore)).join('')}</select>`}
    <select name="days" aria-label="Price history period">${[0,7,30,90].map(n=>option(n,n?'Last '+n+' days':'All time',historyDays)).join('')}</select></div>
    ${failed?'<p class="hint">The archive is unavailable. Showing saved checks only.</p>':''}
    ${total?`<h4>${active?esc(active.description):selected?esc(selected.name):'Starting prices'} · USD</h4>${dropLabel(active)}${trendGraph(visible)}
      <p class="hint">${total} price check${total===1?'':'s'} · Solid dots are in stock. Hollow dots show other stock statuses.</p>
      <div class="shop-list trend-table"><div><b>Retailer</b><b>Latest</b><b>Low</b><b>High</b></div>
        ${visible.map(s=>`<div><strong style="--key:var(--series${s.color})">${esc(s.name)}</strong><span>${money(s.last[1])}</span><span>${money(s.low)}</span><span>${money(s.high)}</span>
          <small>${esc(s.last[2])} · ${stamp(s.last[0])}</small></div>`).join('')}</div>
      <p class="hint">Low and high use in-stock offers only. Prices exclude shipping and tax.${selected?'':' Configurations may vary.'}</p>
      <details><summary>Price and stock changes</summary>
        ${changes.map(([s,t,c,status])=>`<div class="trend-change"><span>${esc(s.name)} · ${esc(status)}<small>${stamp(t)}</small></span><b>${money(c)}</b></div>`).join('')}
      </details>`:`<p class="hint">No recorded prices for this selection. History starts with the first successful inventory check. eBay listings are excluded.</p>`}`
  panel.querySelectorAll('select').forEach(el=>{
    if(el.name===focus)el.focus({preventScroll:true})
    el.onchange=()=>{
      if(el.name==='product'){historyProduct=el.value;historyStore=''}
      else if(el.name==='store')historyStore=el.value
      else historyDays=Number(el.value)
      historyPanel(panel,d)
    }
  })
}
const marketRequests=new Map()
let ebayUnavailableUntil=0
function marketLookup(d,source){
  const query=new URLSearchParams({source,id:d.id,model:deviceKey(d)})
  const key=query.toString(),cached=marketRequests.get(key)
  if(cached?.expires>Date.now())return cached.promise
  const base=local?'/api/market':'https://oarsrcmxwwdxeawkiidq.supabase.co/functions/v1/market'
  const record={expires:Date.now()+30000}
  record.promise=fetch(base+'?'+query,{headers:local?{'X-Tinythumbs':'1'}:{},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(16000)})
    .then(async r=>{
      if(!r.ok)throw Error()
      const result=await r.json()
      if(result.status==='unconfigured')ebayUnavailableUntil=Date.now()+300000
      if(result.status==='ok')record.expires=Date.now()+300000
      return result
    }).catch(()=>({status:'error'}))
  marketRequests.set(key,record)
  return record.promise
}
function marketPanel(d,source,result){
  const q=encodeURIComponent(title(d))
  const target='https://www.ebay.com/sch/i.html?_sacat='+(d.accessory?'0':d.form==='Mini PC'?'179':'139971')+'&_nkw='+q
  const rows=`<h4>${result.sandbox?'Sandbox · Test listings':'Top 5 · Best Match'}</h4><div class="shop-list">${result.items.slice(0,5).map((o,i)=>
    link(o.url,`<b>${i+1}</b><span>${esc(o.title)}<small>${esc(o.condition)}</small></span>${consolePrice(o.price)}${icon('ArrowUpRight',14)}`,'market-item')).join('')}</div>`
  return rows+`<p class="hint" role="status">Checked ${esc(new Date(result.checked).toLocaleString())}</p>`+
    `<div class="row market-links">${link(target,'Search '+shopTabs[source]+icon('ArrowUpRight',14),'btn')}
      ${link(target+'&LH_Sold=1&LH_Complete=1','Sold listings'+icon('ArrowUpRight',14),'btn')}</div>`
}
function showShopTab(d,source){
  const panel=modal.querySelector('.shop-content')
  modal.querySelectorAll('[data-action^="shop-tab:"]').forEach(b=>{
    const selected=b.dataset.action==='shop-tab:'+source
    b.setAttribute('aria-pressed',String(selected))
    b.classList.toggle('selected',selected)
  })
  panel.dataset.source=source
  if(source==='stores'){panel.innerHTML=storePanel(d,panel.selection);return}
  if(source==='variants'){
    const colors=d.shopping.find(o=>o.snapshot&&o.colors?.length)
    if(colors&&!variantListings(d).length){
      panel.innerHTML=`<h4>Color &amp; configuration</h4><p class="hint">Colors listed by ${esc(colors.name)} on ${date(colors.checked)}. Check the store for prices and availability.</p>
        <div class="shop-list">${colors.colors.map(name=>link(colors.url,esc(name)+icon('ArrowUpRight',16),'shop-search')).join('')}</div>`
    }else renderVariants(panel,d,{esc,price,link,option,stamp,icon,dropLabel})
    return
  }
  if(source==='accessories'){
    panel.innerHTML=accessoryStores(d).map(o=>`<h4>Accessories from ${esc(o.name)}</h4>${
      storeOffers(o.accessories.map(a=>({...a,stale:o.stale})),true)}`).join('')+
      '<p class="hint">Starting prices in USD before tax and shipping.</p>'
    for(const img of panel.querySelectorAll('.accessory-thumb img'))img.onerror=()=>img.remove()
    return
  }
  if(source==='history'){panel.replaceChildren();historyPanel(panel,d);return}
  panel.innerHTML=marketPanel(d,source,panel.listings)
}
function initShop(d,tab){
  const variants=modal.querySelector('[data-action="shop-tab:variants"]')
  variants.hidden=!variantListings(d).length&&!d.shopping.some(o=>o.snapshot&&o.colors?.length)
  if(variants.hidden&&tab==='variants')tab='stores'
  const extras=modal.querySelector('[data-action="shop-tab:accessories"]')
  extras.hidden=!accessoryStores(d).length
  if(extras.hidden&&tab==='accessories')tab='stores'
  const ebay=modal.querySelector('[data-action="shop-tab:ebay"]')
  const panel=modal.querySelector('.shop-content')
  ebay.hidden=true
  showShopTab(d,tab==='ebay'?'stores':tab)
  if(ebayUnavailableUntil>Date.now())return
  marketLookup(d,'ebay').then(result=>{
    if(!panel.isConnected||!hasListings(result))return
    panel.listings=result
    ebay.hidden=false
    if(tab==='ebay'&&panel.dataset.source==='stores')showShopTab(d,'ebay')
  })
}
function shopPanel(){
  return `<section class="shopping pad" aria-label="Shopping">
    <div class="heading"><h3>${icon('Cart',18)} Shopping</h3>${button('choose-stores','Choose stores','text')}</div>
    <div class="shop-tabs tabs" role="group" aria-label="Shopping views">${Object.entries(shopTabs).map(([key,label])=>button('shop-tab:'+key,label,'btn')).join('')}</div>
    <div class="shop-content"></div></section>`
}
function detail(id,tab='stores',bookmark=null,home=false){
  const d=home?homeDevice(id):get(id)
  if(!d)return
  const specs=d.accessory?[['Accessory type',d.form],['Connection',d.connections.join(', ')],
    ['Compatible with',d.platforms.join(', ')],['Brand',d.brand]]:d.home?[['Screen layout',d.layout],['Operating system',d.os],['Chipset',d.chip],['Graphics',d.gpu],['Form factor',d.form],
    ...(d.launchPrice?[['US launch',d.year+' · '+price(d.launchPrice)]]:[])]:
    [['Screen',display(d)+(d.panel==='Unknown'?'':' '+d.panel)],['Operating system',d.os],['Chipset',d.chip],['Form factor',d.form]]
  const continuing=modal.open&&id===openId
  const pinned=!continuing&&bookmark?savedDevice(d,bookmark):null
  const selectedImage=continuing?modal.querySelector('.gallery-main')?.dataset.src:pinned?.restore?.image
  const variantState=continuing?modal.querySelector('.shop-content')?.variantState:pinned?.restore?.state
  if(!continuing){historyStore='';historyDays=0;historyProduct=''}
  const item=r=>`<div class="review">${link(r.url,icon(r.url.includes('youtube.com')?'Monitor':'BookOpen')+`<div><strong>${esc(r.publisher||sourcesById(r.source)?.name)}</strong><small>${esc([r.kind||(r.url.includes('youtube.com')?'Video':'Review'),({ja:'Japanese',it:'Italian',pl:'Polish',fr:'French'})[r.language],r.title].filter(Boolean).join(' · '))}</small></div>`+`<b>${r.score==null?'':r.score+'/10'}</b>`+icon('ArrowUpRight',16))}${session&&r.manual?button('delete-review:'+personal.findIndex(p=>p.url===r.url&&p.device===id),icon('Trash2',16),'square','Remove review'):''}</div>`
  const frame=d.retro&&maskedHome(d)?{id:d.id}:d
  dialog(`<div class="property-grid"><div class="property-main"><div class="art big${homeArt(frame)}" ${artStyle(frame)}>${badge(d)}${photo(d,true)}</div><div class="pad">
  <div class="heading"><h2 id="dialogTitle">${esc(title(d))}</h2>${mark(id)}</div>
  <div class="detail-offer" role="status" aria-atomic="true"></div>
  <div class="detail-rating">${ratingBreakdown(d)}<span class="muted">${d.reviews.length} source link${d.reviews.length===1?'':'s'}</span>${compareBtn(id)}</div>
  ${d.home||d.accessory?`<p class="home-description">${esc(d.description)}</p>`:''}
  <dl>${specs.map(([l,v])=>`<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  ${d.photoSource&&!d.image?link(d.photoSource,d.id==='home-xbox-one-x'?'Photo by Evan-Amos · Public domain':'Image from '+esc(d.photoCredit||d.brand),'text photo-credit'):''}
  ${d.resaleGuide?link(d.resaleGuide,'Resale price guide · PriceCharting','text photo-credit'):''}
  ${d.home&&byId[id]?button('open:'+id,'Open handheld properties','text'):''}
  ${!d.home&&!d.managed?link(d.url,(d.announcement?'Announcement':storeName(d))+icon('ArrowUpRight',16),'btn primary'):''}
  ${session&&!d.accessory&&(!d.home||!byId[id])?`<div class="device-tools">${button('edit-device:'+id,icon('Pencil',15)+(d.home?'Edit console':'Edit handheld'),'text')}${button('remove-device:'+id,icon('Trash2',15)+'Remove','text')}</div>`:''}
  </div></div>${shopPanel()}<div class="property-reviews pad">
  <div class="heading"><h3>Reviews &amp; guides</h3>${session?button('add-review:'+id,icon('Plus',15)+'Add review','text'):''}</div>
  <p class="hint">${d.count?'Average of numeric ratings on a 10-point scale. Each scored link counts once.':'No numeric ratings from your enabled sources.'} ${button('rating:'+id,'Refresh scores','text')}</p>
  <div class="reviews">${d.reviews.map(item).join('')}</div>
  <div class="row end"><a href="#sources" class="text">Sources</a>${!d.home&&!d.accessory&&d.screen.length===2?'<a href="#dual" class="text">Dual-screen apps</a>':''}</div></div></div>`,d.home?'console':'detail',id)
  const panel=modal.querySelector('.shop-content')
  panel.variantState=variantState
  panel.updateOffer=()=>{
    const offer=selectedOffer(d,panel.variantState)
    if(panel.variantState?.historyKey!==offer.variant){
      historyProduct=offer.variant?'variant':''
      historyStore=''
      panel.variantState.historyKey=offer.variant
    }
    panel.selection=offer
    modal.querySelector('.property-main .mark').outerHTML=mark(id,offer)
    const summary=modal.querySelector('.detail-offer')
    const listing=d.shopping[0]
    const caption=offer.variant?offer.description:listing?.snapshot&&!listing.stale?
      listing.name+' · '+listing.configuration+' · '+date(listing.checked):d.home||d.accessory?inventoryNote(d,{stamp,price}):'Starting price'
    summary.innerHTML=(offer.stock==='Untracked'?'':consolePrice(offer.price))+
      `<span>${esc(offer.stock==='Untracked'?'No current price tracked':caption)}<span class="sr-only"> · ${esc(offer.stock)}</span></span>`+
      dropLabel(offer.variant?offer:d.shopping[0])
    if(panel.dataset.source==='history')historyPanel(panel,d)
    if(panel.dataset.source==='stores')panel.innerHTML=storePanel(d,offer)
    modal.querySelector('.property-main .badge').outerHTML=badge(offer)
  }
  mountGallery(modal.querySelector('.art.big'),d,title(d),selectedImage,{icon,esc,panel})
  panel.updateOffer()
  initShop(d,tab)
}
function reviewForm(id){
  if(!active().length){toast('Enable a source before adding a review.');return}
  dialog(`<form id="review" class="pad" data-device="${id}"><h2 id="dialogTitle">Add a review</h2><p>${esc(title(get(id)))}</p>
  <label>Source<select name="source">${active().map(s=>option(s.id,s.name)).join('')}</select></label>
  <label>Review or video URL<input name="url" type="url" placeholder="https://…" required></label>
  <div class="row"><label>Published score<input type="number" min="0" step="any" name="score" placeholder="Optional"></label><label>Out of<input type="number" step="any" min="0.01" value="10" name="total" required></label></div>
  <p class="hint">Leave the score empty to look for a published rating automatically. Unscored reviews are linked and excluded from the average.</p>
  <div class="row end">${button('open:'+id,'Cancel','btn')}<button class="btn primary">Save review</button></div></form>`)
}
function panels(values,current,action,symbols){
  return `<div class="tabs">${values.map(v=>button(action+':'+v,(symbols?sprite(symbols[v]||'Library'):'')+esc(v),'btn'+(v===current?' selected':''),'',`aria-pressed="${v===current}"`)).join('')}</div>`
}
let appMedia={},lastAppCheck=0
async function loadAppMedia(){
  if(Date.now()-lastAppCheck<900000)return
  lastAppCheck=Date.now()
  const urls=local?[asset('data/app-media.json')]:[new URL('app-media.json',snapshotUrl),asset('data/app-media.json')]
  for(const url of urls){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(8000)})
      if(!response.ok)continue
      const data=await response.json()
      if(!data||typeof data!=='object'||Array.isArray(data))continue
      appMedia=data
      desktop.app('dual')?.render()
      if(topic==='Dual Screen')desktop.app('community')?.render()
      return
    }catch{ /* Keep the previous artwork until the next check. */ }
  }
}
async function checkDirectory(){
  try{
    const r=await fetch(local?asset('data/gaft.json'):new URL('gaft.json',snapshotUrl),{cache:'no-store',signal:AbortSignal.timeout(8000)})
    if(!r.ok)return
    const next=await r.json()
    if(!Array.isArray(next.entries)||!next.entries.length||!(Date.parse(next.checked)>(Date.parse(gaft.checked)||0)))return
    if(gaft.feeds&&!next.feeds)return
    const updated=directory(curatedApps,next.entries,next.feeds)
    if(updated.length<=curatedApps.length)return
    gaft=next
    apps=updated
    lastAppCheck=0
    for(const id of ['dual','community','info'])desktop.app(id)?.render()
  }catch{ /* Keep the last complete directory. */ }
}
function appImage(app){
  const {image}=appMedia[mediaKey(app)]||{}
  return typeof image==='string'&&/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[a-z0-9+/]+=*$/i.test(image)?image:''
}
function appTile(app){
  const {name,type,repo,desc,slug}=app,symbol=appSymbols[type]
  const {version}=appMedia[mediaKey(app)]||{}
  const src=appImage(app),id='app-'+mediaKey(app)
  const target=appLink(app)
  const credit=app.url&&(!repo||app.unavailable)?esc(new URL(target).hostname):
    app.unavailable?'Repository unavailable · View guide':repo?'github.com/'+esc(repo.split('/')[0]):'GAFT guide'
  const label=[type,app.platform,app.stage].filter(Boolean).join(' · ')
  const summary=type==='Games'&&app.features?'Lower screen · '+app.features:desc
  const game=app.games?.length===1?app.games[0]:app.gameTitle
  const origins=app.sources.map(id=>{
    const url=id==='gaft'?gaftLink(slug):catalogLink(id)
    return target===url?'':link(url,esc(catalogs[id].name)+icon('ArrowUpRight',12),'text')
  }).join('')
  const supported=app.games?.length>1?app.games.join(' · '):''
  return `<article class="panel repo">${link(appLink(app),`
    <div class="heading"><h3>${esc(name)}</h3>${icon('ArrowUpRight',16)}</div>
    <div class="art app-art" data-photo="${esc(id)}" style="${src?artwork(id,src):''}">
      ${src?`<img class="device custom-photo" loading="lazy" alt="" src="${src}">`:''}
      <div class="device placeholder">${sprite(symbol)}</div>
    </div>
    <div class="repo-body"><small>${sprite(symbol)}${esc(label)}</small>
      ${game&&type==='Games'&&!name.toLowerCase().includes(game.toLowerCase())&&summary!=='For '+game+'.'?`<p class="game-name">${esc(game)}</p>`:''}
      <p>${esc(summary)}</p></div>`,'repo-main')}
    ${supported?`<details class="supported-games"><summary>${app.games.length} supported games</summary><p>${esc(supported)}</p></details>`:''}
    <div class="app-credit">${link(target,credit+(version&&version.length<=24?' · '+esc(version):''),'text')}
    ${origins?'<div class="app-origins">'+origins+'</div>':''}</div></article>`
}
function directorySearch(label,value){
  return `<label class="search directory-search">${icon('Search',18)}<input type="search" aria-label="${label}" placeholder="${label}…" value="${esc(value)}"></label>`
}
function dual(main){
  const devices=catalog.filter(d=>d.screen.length>1)
  main.innerHTML=`<section class="hero"><div class="wrap"><h1>Dual Screen</h1>
    ${button('dual-news',icon('Radio',16)+'Dual-screen news','text')}</div></section><div class="wrap section">
    <div class="bar dual-nav"><div class="tabs">
      ${button('dual-view:apps',sprite('Library')+'Apps &amp; games ('+apps.length+')','btn'+(!showHardware?' selected':''),'',`aria-pressed="${!showHardware}"`)}
      ${button('dual-view:devices',sprite('DualScreen')+'Handhelds ('+devices.length+')','btn'+(showHardware?' selected':''),'',`aria-pressed="${showHardware}"`)}
    </div></div>
    ${showHardware?`<div class="cards duo">${devices.map(card).join('')}</div>`:`
    <div class="directory-tools">${directorySearch('Search apps, games or features',appQuery)}
      <select aria-label="Filter by directory" id="app-source"><option value="">All directories</option>${catalogOptions(appSource)}</select>
      <select aria-label="Sort apps and games" id="app-sort">${appSorts.map(([value,title])=>option(value,title,appSort)).join('')}</select>
    </div>
    ${panels(appTypes,appType,'app-type',appSymbols)}
    <div class="directory-meta"><strong role="status"></strong><span class="directory-source"></span></div>
    <div class="app-results"></div><p>Check the project for compatible hardware, firmware and any required original game files.</p>`}</div>`
  if(showHardware)return
  loadAppMedia()
  const draw=()=>{
    const rows=appResults(apps,appType,appQuery,appSort,appSource)
    const checked=appSource==='gaft'?gaft.gaftChecked:appSource?gaft.feeds?.[appSource]?.checked:gaft.checked
    const credit=appSource?link(catalogLink(appSource),catalogs[appSource].name+' '+icon('ArrowUpRight',13),'text'):'Directory'
    main.querySelector('.directory-source').innerHTML=credit+(checked?' · Checked '+date(checked):'')+(gaft.failures?.length&&!appSource?' · Some cached sources':'')
    main.querySelector('[role=status]').textContent=rows.length+' of '+apps.length+' listings'
    main.querySelector('.app-results').innerHTML=rows.length?`<div class="cards duo">${rows.map(appTile).join('')}</div>`:
      empty('No matching projects','Try another name, category or directory.',button('reset-apps','Clear filters','btn'))
    for(const img of main.querySelectorAll('.app-art img'))img.onerror=()=>img.remove()
  }
  main.querySelector('input[type=search]').oninput=e=>{appQuery=e.target.value;draw()}
  main.querySelector('#app-sort').onchange=e=>{appSort=e.target.value;draw()}
  main.querySelector('#app-source').onchange=e=>{appSource=e.target.value;draw()}
  draw()
}
// Older saved feeds predate image discovery. Load their URL index only when
// Community opens, keeping it out of the catalog and browser storage.
let storyImages
function loadStoryImages(){
  if(storyImages)return
  storyImages={}
  fetch(asset('data/community-thumbnails.json?v=2')).then(r=>r.ok?r.json():{}).then(images=>{
    storyImages=images
    desktop.app('community')?.render()
  }).catch(()=>{})
}
function storyMedia(item,symbol='Newspaper'){
  const cached=storyImageUrl(storyImages[item.url])
  const poster=storyImageUrl(item.thumbnail)||cached
  const video=videoPreview(item.url,poster)
  const [src,backup]=unique([video?video.thumbnail:poster,cached]).filter(url=>url&&!(failedPreviews.get(url)>Date.now()))
  const alternate=backup?` data-backup="${esc(backup)}"`:''
  const image=src?`<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"${alternate} src="${esc(src)}">`:''
  if(video)return `<div class="video-preview"><span class="sr-only">Video · </span>${image}${sprite('Play')}</div>`
  const publisher=sourcesById(item.source).name
  const initials=publisher.split(/\s+/).map(word=>word[0]).join('')
  const mark=(initials.length>1?initials:publisher).slice(0,3).toUpperCase()
  return `<div class="article-preview" aria-hidden="true"><span class="publisher-art" data-mark="${esc(mark)}" data-topic="${esc(item.category)}">${icon(symbol,20)}</span>${image}</div>`
}
function feedEntry(item,body,cl){
  const kind=videoPreview(item.url)?'video':item.app?'project':'article'
  const label='Open '+kind+' in new browser tab'
  return `<div class="${cl}">${link(item.url,body,'feed-entry')}
    <a class="feed-external square" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer"
      title="${label}" aria-label="${label}: ${esc(item.title)}">${icon('ArrowUpRight',18)}</a></div>`
}
function storyHighlight({label,icon:symbol,item,coverage}){
  const badge=symbol==='Star'?`<span class="stars">${icon('Star',16)}</span>`:sprite(symbol)
  const heading=`<div class="heading"><span>${badge} ${label}</span></div>`
  if(!item)return `<div class="panel highlight">${heading}<p>${symbol==='Star'?'No other posts in the past seven days.':'No matching posts from your sources yet.'}</p></div>`
  const metric=!coverage?'':Number.isSafeInteger(item.views)?item.views.toLocaleString('en-US')+(item.views===1?' view':' views'):
    coverage>1?coverage+' sources on this topic':item.comments?item.comments+(item.comments===1?' comment':' comments'):''
  return feedEntry(item,`
    ${heading}
    <div class="highlight-title">${storyMedia(item,symbol)}<h3>${esc(item.title)}</h3></div>
    <small>${esc(sourcesById(item.source).name)} · ${date(item.date)}${metric?`<strong>${esc(metric)}</strong>`:''}</small>`,'panel highlight')
}
function community(main){
  loadStoryImages()
  const dualOnly=topic==='Dual Screen'
  if(dualOnly)loadAppMedia()
  const stories=articles()
  const rows=(dualOnly?dualStories(stories,apps,newsSource):stories.filter(s=>topic==='All'||s.category===topic))
    .filter(item=>!newsSource||item.source===newsSource)
  const highlights=topic==='All'&&!newsSource?communityHighlights(stories):[]
  main.innerHTML=hero('Community Feed','New hardware, software updates, reviews, and guides from your sources.')+`<div class="wrap section">
  ${highlights.length?`<section class="highlights" aria-label="Community highlights">${highlights.map(storyHighlight).join('')}</section>`:''}
  <div class="bar"><h2>${dualOnly?'Dual-screen news':'Latest stories'}</h2><div class="right">${dualOnly?button('browse-apps','Browse apps','text'):'<a href="#sources" class="text">Sources</a>'}${button('refresh',icon('RefreshCw',16)+(refreshing?'Checking…':'Refresh'),'btn','',refreshing?'disabled':'')}</div></div>
  <div class="news-filters">${panels(newsTopics,topic,'topic')}</div>
  <div class="directory-tools">${directorySearch(dualOnly?'Search stories, apps and games':'Search stories and publishers',newsQuery)}
    <select id="publisher" aria-label="Filter by source"><option value="">All sources</option>${dualOnly?catalogOptions(newsSource):''}${activeFeeds().map(s=>option(s.id,s.name,newsSource)).join('')}</select></div>
  <div class="directory-meta"><strong role="status"></strong>${dualOnly&&Object.hasOwn(catalogs,newsSource)?link(catalogLink(newsSource),catalogs[newsSource].name+' '+icon('ArrowUpRight',13),'text'):''}</div>
  <div class="news"></div></div>`
  const source=item=>item.app?catalogs[item.source].name:sourcesById(item.source).name
  const draw=()=>{
    const results=rows.filter(s=>matchesText(newsQuery,s.title,source(s),s.app?.desc,s.app?.tags,s.app?.games,s.app?.features,s.app?.platform))
    main.querySelector('[role=status]').textContent=results.length+(results.length===1?' result':' results')
    main.querySelector('.news').innerHTML=results.map(item=>{
      const src=item.app&&appImage(item.app)
      const symbol=item.app?appSymbols[item.category]:({Announcements:'Radio',Features:'Cpu',Reviews:'Star',Guides:'BookOpen'})[item.category]||'Newspaper'
      const preview=item.app?(src?`<img class="story-thumb" loading="lazy" alt="" src="${src}">`:''):storyMedia(item,symbol)
      return feedEntry(item,`${preview||`<div class="story-icon">${icon(symbol,22)}</div>`}
        <div><small>${esc(source(item))} · ${item.app?(item.app.date?'Listed '+esc(item.app.date):'Directory'):date(item.date)}</small><h3>${esc(item.title)}</h3>${item.app?`<p>${esc(item.app.desc)}</p>`:''}</div>
        <span class="tag">${esc(item.category)}</span>`,'story')
    }).join('')||empty('No stories here','Try another topic, search or source.',button('reset-news','Clear filters','btn')+' <a class="text" href="#sources">Sources</a>')
  }
  main.querySelector('input[type=search]').oninput=e=>{newsQuery=e.target.value;draw()}
  draw()
}
function shoppingSources(){
  const list=inventoryStores(),data=shoppingData()
  const count=list.filter(s=>!disabledStores.has(s.url)).length
  return `<div class="bar"><h2>${count} of ${list.length} stores enabled</h2>
    <div class="right">${count<list.length?button('all-stores','Enable all','btn'):''}
    ${session?button('add-store',icon('Plus')+'Add store','btn primary'):''}</div></div>
    <div class="news">${list.map(({url,name,manualOnly},i)=>{
      const feed=data[url],on=!disabledStores.has(url)
      const total=Object.keys(feed?.items||{}).length
      const status=manualOnly?'Manually checked · '+date(observed):feed?.failed?'Check failed':feed?.checked?(feed.partial?'Partial · ':'Checked ')+date(feed.checked):'Awaiting inventory check'
      return `<div class="source"><div class="story-icon">${icon('Cart',21)}</div>
        <div class="source-name">${link(url,esc(name)+icon('ArrowUpRight',14))}<small>${esc(new URL(url).hostname)}${feed?.items?' · '+total+' matches':''}</small></div>
        <small class="status">${status}</small><div class="row">
          ${button('store-toggle:'+i,'','switch','Include '+name,`role="switch" aria-checked="${on}"`)}
          ${session&&!manualOnly&&url!==steamStore.url?button('remove-store:'+i,icon('Trash2',17),'square','Remove '+name+' for everyone'):''}
        </div></div>`
    }).join('')||empty('No shopping sources','No stores are listed yet.')}</div>
    <div class="source-foot"><p>Switches only affect prices and availability in this browser. Automated feeds update every three hours. Manually checked prices show the date they were listed.${session?' Adding or removing a store changes the list for everyone.':''}</p></div></div>`
}
function storeForm(){
  dialog(`<form class="pad" id="store-form"><h2 id="dialogTitle">Add shopping source</h2>
    <label>Store name<input required maxlength="65" name="name" placeholder="Store name"></label>
    <label>Store homepage<input type="url" required name="url" placeholder="https://example.com/"></label>
    <p class="hint">Use a Shopify store with a public USD catalog. Saving starts an inventory check for everyone. Prices appear automatically when it finishes.</p>
    <div class="row end">${button('close','Cancel','btn')}<button class="btn primary">Add store</button></div></form>`)
}
function sourcePage(main){
  const top=hero('Sources',sourceTab==='Shopping'?'Choose which stores appear when they have a listing for a product.':'Publishers and channels that contribute to reviews, scores, and community news.')+
    '<div class="wrap section source-wrap">'+panels(['Publishers','Shopping'],sourceTab,'source-tab',{Publishers:'Library',Shopping:'Cart'})
  if(sourceTab==='Shopping'){main.innerHTML=top+shoppingSources();return}
  main.innerHTML=top+`
  <div class="bar"><h2>${active().length} of ${sources.length} enabled</h2><div class="right">${button('refresh',icon('RefreshCw',16)+(refreshing?'Checking…':'Refresh'),'btn','',refreshing?'disabled':'')}${session?button('add',icon('Plus')+'Add source','btn primary'):''}</div></div>
  <div class="news">${sources.map(s=>{
    const n=devices.flatMap(d=>d.reviews).concat(personal).filter(r=>r.source===s.id).length+
      accessoryData.products.flatMap(d=>d.reviews).filter(r=>r.publisher===s.name).length
    const status=feeds[s.id]?.status
    const note=!s.active?'Disabled':status==='pending'?'Checking for articles…':status==='error'?'Feed unavailable · saved links only':status==='ok'?'Updated '+date(feeds[s.id].checked):s.feed?'Feed included':'Links only'
    return `<div class="source"><div class="story-icon">${icon(s.url.includes('youtube.com')?'Monitor':'Globe',21)}</div>
    <div class="source-name">${link(s.url,esc(s.name)+icon('ArrowUpRight',14))}<small>${esc(new URL(s.url).hostname)} · ${n} catalog link${n===1?'':'s'}</small></div>
    <small class="status">${note}</small>${session?`<div class="row">
    ${button('toggle:'+s.id,'','switch','Enable '+s.name,`role="switch" aria-checked="${s.active}"`)}
    ${button('edit:'+s.id,icon('Pencil',17),'square','Edit '+s.name)}${button('remove:'+s.id,icon('Trash2',17),'square','Remove '+s.name)}</div>`:''}</div>`
  }).join('')||empty('No sources','There are no publishers listed yet.')}</div>
  <div class="source-foot"><p>Disabling a source hides its links and removes its ratings from every average. Store availability is tracked separately.</p>
  ${session?`<div class="row">${button('export',icon('Download',16)+'Export','btn')}${button('import',icon('Upload',16)+'Import','btn')}<input type="file" id="file" accept=".json" hidden>${button('restore','Restore defaults','text')}</div>`:''}</div></div>`
}
function sourceForm(id){
  const s=sourcesById(id)
  dialog(`<form class="pad" id="source-form" data-id="${id||''}"><h2 id="dialogTitle">${s?'Edit':'Add'} source</h2>
  <label>Source name<input name="name" placeholder="Channel or publication" required maxlength="65" value="${esc(s?.name)}"></label>
  <label>Website, feed, or YouTube channel URL<input type="url" name="url" placeholder="https://…" required value="${esc(s?.url)}"></label>
  <label>RSS or Atom feed <span>Optional</span><input type="url" name="feed" value="${esc(s?.feed)}" placeholder="Auto-detect from the URL"></label>
  <p class="hint">New reviews are matched by device name. You can also add direct review links on any handheld page. Use public HTTPS links.</p>
  <div class="row end">${button('close','Cancel','btn')}<button class="btn primary">${s?'Save changes':'Add source'}</button></div></form>`)
  const form=$('#source-form')
  form.elements.url.oninput=()=>{if(s&&form.elements.feed.value===s.feed)form.elements.feed.value=''}
}
function confirmChange(heading,note,action,label){
  dialog(`<div class="pad"><h2 id="dialogTitle">${esc(heading)}</h2><p>${note}</p><div class="row end">${button('close','Cancel','btn')}${button(action,label,'btn primary')}</div></div>`)
}
async function saveSources(){
  newsSource=''
  if(await publish('Update TinyCorner sources'))refresh()
}

async function api(type,value){
  if(!local){
    const {readScore,parseFeed,discover}=await import('./scripts/parse.js')
    if(type==='feed'){
      const def=sources.find(s=>(s.feed||s.url)===value)
      if(def){
        const original=defaults.find(d=>d.id===def.id)
          const selected=preferredFeed(def,current,original,live?.feeds)
          if(selected)return selected
        throw Error('Feed unavailable')
      }
    }
    // Public static hosting can only request sources that permit cross-origin reads.
    const read=async u=>{
      const r=await fetch(safeUrl(u),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
      if(!r.ok)throw Error('Source unavailable')
      return r.text()
    }
    const body=await read(value)
    if(type==='rating')return {score:readScore(body)}
    const feed=discover(body,value)
    if(!feed)throw Error('No feed')
    return {feed,items:parseFeed(feed===value?body:await read(feed),feed)}
  }

  const response=await fetch('/api/'+type+'?'+new URLSearchParams({[type==='stock'?'host':'url']:value}),{headers:{'X-Tinythumbs':'1'}})
  if(!response.ok)throw Error('Could not reach source')
  return response.json()
}
async function rate(url){
  if(new URL(url).hostname.endsWith('youtube.com'))return false
  try {
    const {score}=await api('rating',url)
    if(score!=null){ratings[url]={score,checked:Date.now()};save('ratings',ratings);return true}
  }catch{}
  return false
}
async function syncSource(s){
  const address=s.feed||s.url
  try{
    const {items,feed,checked}=await api('feed',address)
    if(sourcesById(s.id)!==s || address!==(s.feed||s.url))return
    // Keep the configured address stable across automatic discoveries.
    const seen=new Map()
    const bundled=defaults.find(def=>def.id===s.id)?.feed===s.feed?seed[s.id]:[]
    const previous=feeds[s.id]?.address===address?feeds[s.id].items:null
    const scheduled=current.addresses?.[s.id]===address?current.news?.[s.id]:null
    const posters=new Map()
    for(const a of [...(previous||[]),...(scheduled||[])])if(a.thumbnail)posters.set(a.url,a.thumbnail)
    for(const a of [...items,...(previous||bundled||[])]){
      if(seen.has(a.url))continue
      const savedImage=posters.get(a.url)
      seen.set(a.url,!a.thumbnail&&savedImage?{...a,thumbnail:savedImage}:a)
    }
    feeds[s.id]={address,checked:checked||new Date().toISOString(),status:'ok',items:[...seen.values()].slice(0,90)}

    const scores=(!local?[]:items).filter(a=>reviewMatch(a.title,devices)&&a.score==null&&!ratings[a.url]&&new URL(a.url).hostname===new URL(s.url).hostname).slice(0,4)
    await Promise.all(scores.map(a=>rate(a.url)))
    return true
  }catch{
    if(sourcesById(s.id)===s)feeds[s.id]={...feeds[s.id],status:!local&&current.addresses?.[s.id]!==address&&!defaults.some(d=>d.feed===address)?'pending':'error'}
    return false
  }finally{
    save('publishedFeeds',feeds)
  }
}
function readingView(){
  if(modal.dataset.view==='console')return homeDevice(openId)?'console':'dismiss'
  return catalogView(modal.dataset.view,openId,allById,compare)
}
function updateReadingView(){
  if(!modal.open)return
  const view=readingView()
  if(view==='defer')return
  if(view==='dismiss'){
    modal.close()
    toast('A device you were viewing is no longer listed.')
    return
  }
  const top=modal.scrollTop,left=modal.querySelector('.scroller')?.scrollLeft
  const expanded=new Set([...modal.querySelectorAll('.rated[aria-expanded="true"]')].map(b=>b.dataset.action))
  const focus=document.activeElement
  const action=focus?.dataset.action,href=focus?.getAttribute('href')
  if(view==='comparison')comparison()
  else detail(openId,modal.querySelector('.shop-content')?.dataset.source,null,view==='console')
  for(const b of modal.querySelectorAll('.rated'))if(expanded.has(b.dataset.action))toggleScores(b)
  modal.scrollTop=top
  const scroller=modal.querySelector('.scroller')
  if(left&&scroller)scroller.scrollLeft=left
  const target=[...modal.querySelectorAll('button,a')].find(el=>
    (action&&el.dataset.action===action)||(href&&el.getAttribute('href')===href))
  const restoreFocus=target||modal.querySelector('.close')
  restoreFocus.focus({preventScroll:true})
}
function updatePage(){
  rebuild()
  $('.saved b').textContent=savedCount()
  desktop.refresh()
  tray()
  updateReadingView()
}
function inventoryStatus(){
  let latest=Date.parse(initial)
  for(const offer of [...Object.values(offers),...Object.values(shoppingData())]){
    const checked=Date.parse(offer?.checked)
    if(checked>latest)latest=checked
  }
  const moment=new Date(latest)
  const time=moment.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
  const status=$('#fresh')
  status.title='Latest inventory check · '+moment.toLocaleString(undefined,{dateStyle:'full',timeStyle:'long'})
  status.innerHTML=`<span>Prices in USD · </span>Inventory checked <time datetime="${moment.toISOString()}">${date(moment)} · ${time}</time>`
}
async function refresh(explicit=false){
  if(refreshing)return
  refreshing=true
  checkDirectory()
  if(explicit){updatePage();await checkLive()}
  const updated=await loadSnapshot()
  const targets=activeFeeds().filter(s=>explicit||updated||!feeds[s.id]?.checked||Date.now()-Date.parse(feeds[s.id].checked)>900000)
  const checks=await Promise.all(targets.map(syncSource))
  refreshing=false
  if(updated||targets.length||explicit)updatePage()
  inventoryStatus()
  if(explicit)toast(targets.length?`Updated ${checks.filter(Boolean).length} of ${targets.length} feeds. Saved links are kept.`:'No enabled sources.')
}
let checkingStores=false
async function stock(){
  if(!local||checkingStores)return
  checkingStores=true
  const checked=read('storeChecks',{})
  const pending=inventoryStores().filter(s=>!s.manualOnly&&(!checked[s.url]||Date.now()-checked[s.url]>3600000))
  async function check({url}){
    try{
      const data=await api('stock',new URL(url).hostname)
      Object.assign(offers,data.stock)
      localShopping[url]=data.shopping
      for(const id of Object.keys(data.shopping.items)){
        const model=get(id)
        if(!model)continue
        const key='history.'+id
        const previous=read(key,null),feeds={[url]:data.shopping}
        annotatePrices(previous,model,feeds)
        save(key,recordPrices(previous,model,feeds))
      }
      checked[url]=Date.now()
    }catch{localShopping[url]={...localShopping[url],failed:true}}
  }
  for(let i=0;i<pending.length;i+=3){
    await Promise.all(pending.slice(i,i+3).map(check))
    save('localShopping',localShopping);save('stock',offers);save('storeChecks',checked)
    inventoryStatus();updatePage()
  }
  checkingStores=false
}

function deviceForm(id,home=false){
  if(home){
    const d={form:'Home console',layout:'TV / monitor',os:'',stock:'Check store',...homeModels(changes).find(d=>d.id===id)}
    const field=(key,label,attributes='')=>`<label>${label}<input name="${key}" value="${esc(d[key])}" ${attributes}></label>`
    const pick=(key,label,choices)=>`<label>${label}<select name="${key}">${choices.map(v=>option(v,v,d[key])).join('')}</select></label>`
    const priceAttrs='type="number" step="0.01" min="0.01" max="99999"'
    dialog(`<form class="pad device-form" id="device-form" data-home="true" data-id="${id||''}">
      <h2 id="dialogTitle">${id?'Edit':'Add'} home console</h2>
      <p class="hint">Saving publishes this device for everyone. Supported stores supply live prices and stock.</p>
      <div class="pair">${field('brand','Brand','required maxlength="32"')}${field('name','Model','required maxlength="60"')}</div>
      ${field('url','Product URL','type="url" required')}
      <div class="pair">${pick('form','Form factor',['Home console','Dockable PC','Mini PC'])}${pick('layout','Screen layout',['TV / monitor','Built-in + TV','Single screen'])}</div>
      <div class="pair">${field('chip','Chipset','maxlength="70"')}${field('gpu','Graphics','maxlength="70"')}</div>
      <div class="pair">${field('os','Operating system','maxlength="40"')}${field('image','Photo URL (optional)','type="url"')}</div>
      <div class="pair">${field('year','Launch year','type="number" min="1970" max="2100"')}${field('launchPrice','US launch price',priceAttrs)}</div>
      <div class="pair">${field('price','Manual price (USD)',priceAttrs)}${pick('stock','Availability',groupOptions.Availability)}</div>
      <label>Description<textarea name="description" maxlength="1000" rows="3">${esc(d.description)}</textarea></label>
      <div class="row end">${button(id?'console:'+id:'close','Cancel','btn')}<button class="btn primary">Save console</button></div>
    </form>`)
    return
  }
  const d=byId[id]?info(byId[id]):{screen:[],stock:'Check store',form:'Unknown',os:'Unknown',panel:'Unknown'}
  const field=(name,label,value,attributes='')=>`<label>${label}<input name="${name}" value="${esc(value)}" ${attributes}></label>`
  const pick=(name,label,choices)=>`<label>${label}<select name="${name}">${unique([...choices,d[name]]).map(v=>option(v,v,d[name])).join('')}</select></label>`
  const inches='type="number" step="0.01" min="0.1" max="30"'
  dialog(`<form class="pad device-form" id="device-form" data-id="${id||''}">
    <h2 id="dialogTitle">${id?'Edit':'Add'} handheld</h2>
    <p class="hint">Saving publishes this handheld to everyone through GitHub.</p>
    <div class="pair">${field('brand','Brand',d.brand,'required maxlength="32" list="brands" placeholder="Retroid"')}${field('name','Model',d.name,'required maxlength="60" placeholder="Pocket Duo"')}</div>
    <datalist id="brands">${groupOptions.Brand.map(v=>option(v,v)).join('')}</datalist>
    ${field('url','Store or announcement URL',d.url,'type="url" required placeholder="https://…"')}
    <div class="pair">${field('price','Starting price (USD)',d.price,'type="number" step="0.01" min="0.01" max="99999" placeholder="Unknown"')}${pick('stock','Availability',groupOptions.Availability)}</div>
    <div class="pair">${pick('os','Operating system',groupOptions['Operating system'])}${pick('form','Form factor',groupOptions['Form factor'])}</div>
    <div class="pair">${field('screen','Main screen (inches)',d.screen[0],inches)}${field('bottom','Second screen (inches)',d.screen[1],inches)}</div>
    <div class="pair">${pick('panel','Display',groupOptions['Display type'])}${field('chip','Chipset',d.chip==='Unknown'?'':d.chip,'maxlength="55" placeholder="Unknown"')}</div>
    ${field('image','Photo URL (optional)',d.image,'type="url" placeholder="https://…"')}
    <div class="row end">${button(id?'open:'+id:'close','Cancel','btn')}<button class="btn primary">${id?'Save changes':'Add handheld'}</button></div>
    </form>`)
}
async function submitDevice(form,url){
  const fields=new FormData(form),value=k=>String(fields.get(k)??'').trim()
  const old=get(form.dataset.id)
  const name=value('name'),brand=value('brand'),chip=value('chip')||'Unknown'
  if(!name||!brand||!normalize(brand+name))return toast('Please enter a brand and model.')
  if(value('bottom')&&!value('screen'))return toast('Add the main screen size first.')
  if(value('image')&&!safeUrl(value('image')))return toast('Enter an HTTPS image URL.')
  const match=[...devices,...hiddenDevices,...homeModels({edits:changes.edits})].find(d=>d.id!==old?.id&&deviceKey(d)===normalize(brand+name))
  if(match)return toast('That model already exists. Check removed devices under Catalog changes.')
  const home=form.dataset.home==='true'
  if(home&&value('launchPrice')&&!value('year'))return toast('Enter the year for the launch price.')
  const id=old?.id||(home?'home-custom-':'custom-')+crypto.randomUUID()
  const d={id,name,brand,chip,image:safeUrl(value('image')),url,price:+value('price')||null,
    stock:value('stock'),os:value('os'),form:value('form'),panel:value('panel'),
    screen:[value('screen'),value('bottom')].filter(Boolean).map(Number),checked:new Date().toISOString(),manual:true,
    reviews:byId[id]?.reviews||[]}
  if(home)Object.assign(d,{home:true,os:d.os||'Unknown',panel:'Unknown',layout:value('layout'),
    gpu:value('gpu')||'Unknown',year:+value('year')||undefined,launchPrice:+value('launchPrice')||undefined,
    description:value('description')})
  changes.edits=changes.edits.filter(item=>item.id!==id).concat(d)
  if(!old)desktop.app(home?'consoles':'handhelds')?.reset()
  await publish((old?'Edit':'Add')+(home?' a home console':' a handheld'))
}
const deviceRevert=id=>planRevert(changes,id,{base,homeModels,handheldModels})
function manage(home=false){
  const noun=home?'console':'handheld'
  const hidden=home?homeModels({edits:changes.edits}).filter(d=>changes.removed.includes(d.id)):hiddenDevices
  const changed=changes.edits.filter(d=>Boolean(d.home)===home&&!changes.removed.includes(d.id))
  const rows=(items,action,label)=>items.map(d=>{
    const revert=action==='edit-device'&&deviceRevert(d.id)
    return `<div class="change-row"><span>${esc(title(d))}</span><div class="change-actions">
      ${button(action+':'+d.id,label,'text')}
      ${revert?button('revert-device:'+d.id,'Revert to original','text'):''}
    </div></div>`
  }).join('')
  dialog(`<div class="pad"><h2 id="dialogTitle">Catalog changes</h2>
    <p class="hint">Your changes publish to the shared catalog. Restore a removed device to make it visible to everyone again.</p>
    <h3>Removed ${noun}s</h3>${rows(hidden,'recover','Restore')||'<p class="hint">None removed.</p>'}
    <h3>Added or edited</h3>${rows(changed,'edit-device','Edit')||'<p class="hint">No personal edits yet.</p>'}
    <div class="row end">${button('export-devices',icon('Download',16)+'Export changes','btn')}${button(home?'new-device:home':'new-device','Add '+noun,'primary btn')}</div>
  </div>`)
}

let importing
document.addEventListener('submit',async e=>{
  if(e.target.id==='github-registration'||e.target.id==='desktop-search')return
  e.preventDefault()
  if(!session||pending)return
  const form=e.target, fields=new FormData(form)
  if(form.id==='info-form'){
    const topic=topics.find(t=>t.key===form.dataset.key)
    if(!topic)return
    changes[topic.key]=fields.get('text')
    await publish('Update '+topic.name)
    return
  }
  const url=safeUrl(fields.get('url'))
  if(!url)return toast('Enter a public HTTPS address.')
  if(form.id==='store-form'){
    try{changes.retailers=retailerList([...stores(),{url,name:fields.get('name')}])}
    catch(error){return toast(error.message)}
    await publish('Add shopping source')
    return
  }
  if(form.id==='device-form')return submitDevice(form,url)
  if(form.id==='source-form'){
    const name=fields.get('name').trim(),old=sourcesById(form.dataset.id)
    let feed=safeUrl(fields.get('feed'))
    if(!name)return toast('Enter a source name.')
    if(fields.get('feed')&&!feed)return toast('Use an HTTPS feed address.')
    if(sources.some(s=>s!==old&&(s.url===url||s.feed===url||feed&&s.feed===feed)))return toast('This source is already on your list.')
    if(!old&&sources.length>=100)return toast('The list holds up to 100 sources.')
    const matched=defaults.find(s=>s.url===url||s.feed===url)
    if(matched?.feed&&!feed)feed=matched.feed
    const s={id:old?.id||(!sourcesById(matched?.id)&&matched?.id)||crypto.randomUUID(),name,url,feed,active:old?.active??true}
    if(old){
      if(defaults.some(d=>d.id===s.id)&&old.url!==url){
        // A new publisher must not inherit another publisher's catalog reviews.
        s.id=crypto.randomUUID()
      }
      if(old.url!==url||old.feed!==feed)delete feeds[old.id]
      sources.splice(sources.indexOf(old),1,s)
    }else sources.push(s)
    await saveSources()
  }else if(form.id==='review'){
    const device=form.dataset.device,source=fields.get('source'),raw=fields.get('score'),total=+fields.get('total')
    if(+raw>total)return toast('Score must fit the rating scale.')
    if(get(device).reviews.some(r=>r.url===url))return toast('That link is already included.')
    const score=raw===''?null:Math.round(1000*Number(raw)/total)/100
    const r={device,source,url,manual:true,score}
    personal.push(r)
    if(await publish('Add a device review')){
      detail(device)
      if(score==null&&await rate(url))updatePage()
    }
  }
})
document.addEventListener('change',async e=>{
  const el=e.target
  if(el.id==='publisher'){newsSource=el.value;desktop.app('community')?.render()}
  if(el.id==='file'&&el.files.length){
    try{
      const file=el.files[0]
      if(file.size>500000)throw Error()
      importing=sourceList(JSON.parse(await file.text()))
      confirmChange('Import sources?','Replace the public source list with '+importing.length+' saved sources?','do-import','Import')
    }catch{toast('Choose a valid Tinythumbs source list (.json).')}
    el.value=''
  }
})
function exportSources(list=sources,filename='tinythumbs-sources.json'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(list,null,2)],{type:'application/json'}))
  a.download=filename;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
document.addEventListener('click',async e=>{
  if(e.defaultPrevented)return
  const el=e.target.closest('[data-action]')
  if(!el)return
  const [act,id,val]=el.dataset.action.split(':'),s=sourcesById(id)
  if(pending)return
  if(!session&&['new-device','catalog-changes','edit-device','remove-device','hide','recover','export-devices','add-review','delete-review','toggle','add','edit','remove','delete','import','do-import','restore','defaults'].includes(act))return
  switch(act){
    case 'accessory-history':{
      const d=openDevice()
      if(!d)return
      historyProduct=el.dataset.product
      historyStore=''
      showShopTab(d,'history')
      const tab=modal.querySelector('[data-action="shop-tab:history"]')
      tab.focus({preventScroll:true})
      tab.scrollIntoView({block:'nearest'})
      break
    }
    case 'shop-tab':if(Object.hasOwn(shopTabs,id)&&openDevice())showShopTab(openDevice(),id);break
    case 'choose-stores':
      sourceTab='Shopping';modal.close()
      location.hash='sources';desktop.route();desktop.app('sources')?.render();break
    case 'source-tab':
      sourceTab=id;desktop.app('sources')?.render();break
    case 'all-stores':
    case 'store-toggle':{
      if(act==='all-stores')disabledStores.clear()
      else{
        const url=inventoryStores()[id]?.url
        if(!url)return
        if(disabledStores.has(url))disabledStores.delete(url)
        else disabledStores.add(url)
      }
      save('disabledStores',[...disabledStores]);updatePage()
      if(id)document.querySelector(`[data-action="store-toggle:${id}"]`)?.focus({preventScroll:true})
      break
    }
    case 'add-store':if(session)storeForm();break
    case 'remove-store':
      if(session&&stores()[id])confirmChange('Remove '+stores()[id].name+'?', 'This removes the shopping source and its offers for everyone.','drop-store:'+id,'Remove store')
      break
    case 'drop-store':
      if(session&&stores()[id]){
        changes.retailers=stores().filter((_,i)=>i!==Number(id))
        await publish('Remove shopping source')
      }
      break
    case 'edit-info':if(session)editInfo(id);break
    case 'login':if(!session){modal.close();await signIn()}break
    case 'logout':await signOut();break
    case 'new-device':deviceForm(null,id==='home');break
    case 'catalog-changes':manage(id==='home');break
    case 'edit-device':deviceForm(id,Boolean(get(id)?.home));break
    case 'revert-device':
    case 'confirm-revert':{
      if(!session)return
      const plan=deviceRevert(id)
      if(!plan)return toast('No original record is available. Nothing was changed.')
      if(act==='revert-device'){
        confirmChange('Revert '+title(plan.edit)+' to original?',
          'This clears your manual edits and restores the catalog entry for <strong>'+esc(title(plan.original))+'</strong> for all visitors. Separately added reviews are kept.',
          'confirm-revert:'+id,'Revert to original')
        break
      }
      changes.edits=plan.remaining
      if(await publish('Revert device to original'))manage(Boolean(plan.edit.home))
      break
    }
    case 'remove-device':confirmChange('Remove '+title(get(id))+'?', 'This removes the device for all visitors, including after automatic updates. You can restore it in Catalog changes.','hide:'+id,'Remove device');break
    case 'hide':
      changes.removed.push(id)
      if(await publish('Remove a device')){for(const [key,entry] of saved)if(entry.id===id)saved.delete(key);storeBookmarks()}
      break
    case 'recover':
      changes.removed=changes.removed.filter(k=>k!==id)
      desktop.app(id.startsWith('home-')?'consoles':'handhelds')?.reset();await publish('Restore a device');break
    case 'export-devices':exportSources(sharedState(),'overrides.json');break
    case 'theme':theme=theme==='dark'?'light':'dark';save('desktopTheme',theme);header();break
    case 'console':{
      const device=consoles().find(d=>d.id===id)
      if(device){
        if(el.closest('#start-menu'))desktop.open('consoles')
        detail(id,'stores',saved.get(el.closest('[data-bookmark]')?.dataset.bookmark),true)
      }
      break
    }
    case 'open':
      if(el.closest('#start-menu')&&get(id)?.accessory)desktop.open('accessories')
      detail(id,'stores',saved.get(el.closest('[data-bookmark]')?.dataset.bookmark));break
    case 'save':{
      const selection=modal.contains(el)?modal.querySelector('.shop-content')?.selection:null
      const home=el.closest('.home-card')||modal.contains(el)&&modal.dataset.view==='console'
      const bookmark=bookmarkVariant(get(id),selection)
      const key=el.closest('[data-bookmark]')?.dataset.bookmark||bookmarkKey(id,bookmark)
      if(!saved.delete(key)){
        saved.set(key,{id,...bookmark,...(home?{home:true}:{})})
        if(bookmark)toast('Saved '+bookmark.label)
      }
      storeBookmarks()
      document.querySelectorAll('[data-action="save:'+id+'"]').forEach(b=>{
        if(!b.closest('[data-bookmark]'))b.outerHTML=mark(id,modal.contains(b)?selection:null)
      })
      desktop.app('saved')?.refresh()
      break
    }
    case 'compare':
      if(compare.includes(id))compare=compare.filter(k=>k!==id)
      else if(compare.length===3)return toast('Choose up to three devices. Remove one to make room.')
      else{
        if(el.closest('.home-card')||modal.contains(el)&&modal.dataset.view==='console')compareHome.add(id)
        else compareHome.delete(id)
        compare.push(id)
      }
      document.querySelectorAll('[data-action="compare:'+id+'"].compare').forEach(b=>b.outerHTML=compareBtn(id))
      tray();break
    case 'show-compare':metric='overall';comparison();break
    case 'rated':toggleScores(el);break
    case 'chart':$('.bench').focus({preventScroll:true});$('.bench').scrollIntoView({block:'start'});break
    case 'metric':
      if(!Object.hasOwn(metrics,id))break
      metric=id
      $('.bench').innerHTML=benchmarkChart(compare.map(compared).filter(d=>!d.accessory))
      $('.bench [aria-pressed="true"]').focus({preventScroll:true})
      break
    case 'clear-compare':compare=[];compareHome.clear();render();break
    case 'close':modal.close();break
    case 'rating':{
      const links=(openDevice()||get(id)).reviews.filter(r=>!r.manual&&!isGuide(r)&&!r.url.includes('youtube.com'))
      if(!links.length)return toast('No web reviews to refresh.')
      el.disabled=true;el.textContent='Checking…'
      const scores=await Promise.all(links.map(r=>rate(r.url)))
      updatePage();toast(scores.some(Boolean)?'Published ratings updated.':'No new ratings found. Previous scores kept.');break
    }
    case 'add-review':reviewForm(id);break
    case 'delete-review':{
      const [removed]=personal.splice(+id,1)
      if(await publish('Remove a review'))detail(removed.device);break
    }
    case 'dual-news':{
      const news=desktop.open('community')
      topic='Dual Screen';newsSource='';newsQuery='';news.render()
      $('[data-app="community"] .pane').scrollTop=0
      break
    }
    case 'browse-apps':{
      const dualApp=desktop.open('dual')
      showHardware=false;dualApp.render()
      $('[data-app="dual"] .pane').scrollTop=0
      break
    }
    case 'dual-view':showHardware=id==='devices';desktop.app('dual')?.render();break
    case 'reset-news':topic='All';newsQuery='';newsSource='';desktop.app('community')?.render();break
    case 'topic':
      if(Object.hasOwn(catalogs,newsSource))newsSource=''
      topic=id;desktop.app('community')?.render();break
    case 'reset-apps':appType='All';appQuery='';appSource='';desktop.app('dual')?.render();break
    case 'app-type':appType=id;desktop.app('dual')?.render();break
    case 'toggle':s.active=!s.active;await saveSources();break
    case 'add':sourceForm();break
    case 'edit':sourceForm(id);break
    case 'remove':confirmChange('Remove '+s.name+'?','This removes its stories and linked reviews for everyone. This also deletes manually attached reviews from this source.','delete:'+id,'Remove source');break
    case 'delete':
      sources=sources.filter(x=>x!==s);delete feeds[id]
      personal=personal.filter(r=>r.source!==id);await saveSources();break
    case 'export':exportSources();break
    case 'import':$('#file').click();break
    case 'do-import':sources=importing;feeds={};await saveSources();break
    case 'restore':confirmChange('Restore default sources?','Bring back the original sources and enable them. Your custom sources will stay on the list.','defaults','Restore');break
    case 'defaults':
      sources=[...structuredClone(defaults),...sources.filter(a=>!defaults.some(s=>a.id===s.id||a.url===s.url))]
      for(const d of defaults)delete feeds[d.id]
      await saveSources();break
    case 'refresh':refresh(true);break
  }
})
modal.addEventListener('click',e=>{
  if(e.target===modal){
    const b=modal.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()
  }
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.body.classList.remove('filter-open')
})
let desktopStarted=false
function render(){
  document.body.classList.toggle('owner',Boolean(session))
  if(admin){
    $('#access').hidden=Boolean(session)
    $('#workspace').hidden=!session
    if(!session)document.title='Tinythumbs · Owner sign-in'
  }
  header();tray()
  // Restore window sizes and scrolling only after the editor becomes visible.
  if(!desktopStarted&&(!admin||session)){
    desktopStarted=true
    desktop.startDesktop()
  }else desktop.render()
}
rebuild()
render()
if(admin)signIn(true)
inventoryStatus()
refresh();stock()
setInterval(()=>{if(!document.hidden){refresh();stock()}},900000)
// Filter unchanged revisions on the server. During the publication window,
// stale Pages data must not undo a recent save, including a source removal.
const deferLive=()=>pending||(modal.open&&readingView()==='defer')
async function checkLive(initialRequest){
  if(local||checkingLive||(!initialRequest&&document.hidden))return
  checkingLive=true
  try{
    const row=await (initialRequest||readLive(live?.revision).catch(()=>null))
    if(deferLive())return
    let next=row?.catalog
    if(!row){
      if(live&&Date.now()-Date.parse(live.published_at)<1800000)return
      if(session||Date.now()-lastStaticCheck<120000)return
      lastStaticCheck=Date.now()
      const r=await fetch(asset('data/overrides.json'),{cache:'no-store',signal:AbortSignal.timeout(6000)})
      if(!r.ok||deferLive()||session)return
      next=await r.json()
      if(deferLive()||session)return
      if(!live&&JSON.stringify(next)===JSON.stringify(shared))return
    }
    // Device-only revisions can update the catalog without rereading feeds.
    const previousFeeds=live?.feeds
    const previousSources=sources
    // Editors keep their GitHub file SHA and draft. They still see fresh stories.
    if(!session){
      // Older live-cache rows omit the text, even when Pages already has it.
      const data={...next}
      if(row)data.retailers??=shared.retailers
      if(row)for(const {key} of topics)data[key]??=shared[key]
      applyShared(data)
      if(!validNewsSource(newsSource))newsSource=''
      for(const id of Object.keys(feeds)){
        const s=sourcesById(id)
        if(!s||!s.active||feeds[id].address!==(s.feed||s.url))delete feeds[id]
      }
    }
    live=row||null
    if(!previousFeeds||JSON.stringify(previousSources)!==JSON.stringify(sources)||
      JSON.stringify(previousFeeds)!==JSON.stringify(live?.feeds)){
      await Promise.all(activeFeeds().map(syncSource))
    }
    updatePage()
  }catch{ /* The static catalog and scheduled feed remain available offline. */ }
  finally{
    checkingLive=false
    if(!document.hidden&&!deferLive()&&(current.updated||!refreshing)){
      const updated=await watchInventory(stores(),live,current,loadSnapshot)
      if(updated){
        await Promise.all(activeFeeds().map(syncSource))
        inventoryStatus();updatePage()
      }
    }
  }
}
if(!local){
  checkLive(firstLive)
  setInterval(()=>checkLive(),10000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkLive()})
  window.addEventListener('online',()=>checkLive())
  modal.addEventListener('close',()=>{if(!pending)checkLive()})
}
window.addEventListener('pageshow',e=>{if(e.persisted&&admin&&!session)signIn(true)})
window.addEventListener('pagehide',()=>{if(session){session=null;modal.close();render()}})
