import {icon} from './assets/icons.js?v=pixx2'
import {frontViews} from './assets/front-views.js'
import {readLive,preferredFeed,catalogView,visibleBookmarks} from './live.js?v=2'
import {benchmarks,withChip} from './benchmarks.js?v=auto1'
import { discoverDevices, deviceKey, combine, defaults, safeUrl, normalize, category, aggregate, reviewMatch, sourceList, isNewListing } from './lib.js'

const $=s=>document.querySelector(s)
const main=$('#main'), modal=$('#modal')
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
if(!admin){
  // Drop any old tab-scoped editor credentials from before the domain split.
  try{sessionStorage.removeItem('tinycorner.session');sessionStorage.removeItem('tinycorner.oauth')}catch{}
}
const firstLive=local?null:readLive().catch(()=>null)
const [base,photos,seed,apps,shared]=await Promise.all(['devices','photos','news','apps','overrides'].map(n=>fetch(asset('data/'+n+'.json'),n==='overrides'?{cache:'no-store'}:{}).then(r=>r.json())))
let live=null,checkingLive=false,lastStaticCheck=Date.now()
const snapshotUrl='https://raw.githubusercontent.com/SirTinythumbs/TinyCorner/updates/latest.json'
let current=read('latest',{})
let devices=[],byId={},hiddenDevices=[]
let session=null, pending=false
let changes, sources, personal
function applyShared(data){
  changes={edits:data.edits,removed:data.removed}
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
    newsSource=''
    modal.close();rebuild();route();refresh()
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
function rebuildDevices(){
  const published=combine(base,[],changes.edits,[])
  const enabled=new Set(active().map(s=>s.id))
  const automatic=(current.extra||[]).filter(d=>isNewListing(d,base)&&(!d.source||enabled.has(d.source)))
  automatic.push(...discoverDevices(articles(),[...published,...automatic]))
  const all=combine(base,automatic,changes.edits,[]).map(d=>withChip(d,current.chipHints))
  hiddenDevices=all.filter(d=>changes.removed.includes(d.id))
  devices=all.filter(d=>!changes.removed.includes(d.id))
  devices.sort((a,b)=>Number(b.id.startsWith('custom-'))-Number(a.id.startsWith('custom-')))
  byId=Object.fromEntries(devices.map(d=>[d.id,d]))
  compare=compare.filter(id=>byId[id])
  groupOptions.Brand=unique([...primaryBrands,...devices.map(d=>d.brand)])
  groupOptions.Chipset=unique(devices.map(d=>d.chip)).sort()
}
async function loadSnapshot(){
  try{
    const response=await fetch(snapshotUrl,{cache:'no-store',signal:AbortSignal.timeout(9000)})
    if(!response.ok)return false
    const snapshot=await response.json()
    if(!snapshot.updated||!snapshot.news)return false
    current=snapshot
    save('latest',current)
    for(const [id,entry] of Object.entries(snapshot.stock||{})){
      if(!offers[id]||offers[id].checked<entry.checked)offers[id]=entry
    }
    ratings={...snapshot.ratings,...ratings}
    return true
  }catch{return false}
}
const sourcesById=id=>sources.find(s=>s.id===id)

let feeds=read('publishedFeeds',{}),offers=read('stock',{}),ratings=read('ratings',{})
let saved=new Set(read('saved',[])),compare=[],theme=read('theme','dark')
let query='',sort='Featured',view=read('view','grid'),filters={},range=[0,600],expanded=false
let topic='All',newsSource='',appType='All',page,openId,refreshing=false
const unique=a=>[...new Set(a)]
const price=n=>n==null?'Check price':'$'+n.toLocaleString('en-US',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2})
const title=d=>d.brand+' '+d.name
const display=d=>d.screen.length?d.screen.map(x=>x+'″').join(' + '):'Unknown'
const storeName=d=>new URL(d.url).hostname.replace('www.','')
const info=d=>({checked:initial,...d,...(d.manual?{}:offers[d.id])})
const active=()=>sources.filter(s=>s.active)
function articles(){
  return active().flatMap(s=>{
    const data=(feeds[s.id]?.address===(s.feed||s.url)?feeds[s.id]?.items:null)??(defaults.find(def=>def.id===s.id)?.feed===s.feed?seed[s.id]:null)??[]
    return data.map(a=>({...a,source:s.id,category:category(a.title)}))
  }).sort((a,b)=>b.date.localeCompare(a.date))
}
let catalog=[]
function rebuild(){
  rebuildDevices()
  const ids=new Set(active().map(s=>s.id)),found={}
  for(const a of articles()){
    const model=reviewMatch(a.title,devices)
    if(model)(found[model.id]??=[]).push(a)
  }
  catalog=devices.map(d=>{
    const links=new Map()
    for(const r of [...(found[d.id]||[]),...d.reviews,...personal.filter(p=>p.device===d.id)]){
      if(ids.has(r.source))links.set(r.url,{...r,score:r.score??ratings[r.url]?.score})
    }
    const reviews=[...links.values()]
    return {...info(d),reviews,...aggregate(reviews)}
  })
}
const get=id=>catalog.find(d=>d.id===id)
const handheldsTitle='Handheld Explorinator'
const navItems=[['handhelds','Gamepad2','Handhelds'],['dual','Rows2','Dual Screen'],['community','Radio','Community'],['sources','Library','Sources']]
function header(){
  if(admin)$('#account').innerHTML=session?button('logout','Sign out','text'):''
  document.documentElement.dataset.theme=theme
  $('nav').innerHTML=navItems.map(([id,g,label])=>`<a href="#${id}" ${id===page?'aria-current="page"':''}>${icon(g,19)}${label}</a>`).join('')
  $('.tools').innerHTML=`<a class="saved ${page==='saved'?'selected':''}" href="#saved">${icon('Bookmark',19)}<span>Saved</span><b>${visibleBookmarks(saved,byId)}</b></a><i></i>${button('theme',icon(theme==='dark'?'Sun':'Moon',20),'square','Use '+(theme==='dark'?'light':'dark')+' theme')}`
}
const sparks=`<svg class="sparks" viewBox="0 0 38 38" aria-hidden="true"><path fill="#ffda77" d="M14 4h4v7h4v4h6v4h-6v4h-4v7h-4v-7h-4v-4H4v-4h6v-4h4zM30 0h3v4h4v3h-4v4h-3V7h-4V4h4z"/><path fill="#ffafa0" d="M28 26h3v3h3v3h-3v4h-3v-4h-3v-3h3z"/></svg>`
function hero(name,subtitle,search=false){
  return `<section class="hero ${search?'':'short'}"><div class="wrap"><h1>${name}${sparks}</h1><p>${subtitle}</p>
  ${search?`<label class="search">${icon('Search',21)}<input id="search" aria-label="Search handhelds" autocomplete="off" placeholder="Search handhelds, brands, or chipsets…" value="${esc(query)}">${button('clear-search',icon('X'),'square','Clear search')}<kbd>/</kbd></label>`:''}</div></section>`
}
const views=frontViews()
const idWidth=id=>id==='ayaneo-pocket-ds'?720:640
function frontPhoto(d,view){
  const {width,height,planes}=view
  const url=asset('assets/devices/'+d.id+'.webp')
  const html=planes.map(({h,radius,transform})=>
    `<div style="overflow:hidden;height:${h}px;--case:${radius};border-radius:var(--case)"><img alt="" width="${idWidth(d.id)}" style="display:block;transform-origin:0 0;transform:matrix3d(${transform})" src="${url}"></div>`
  ).join('')
  return `<svg class="device" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title(d))}"><foreignObject width="${width}" height="${height}">${html}</foreignObject></svg>`
}
function photo(d){
  if(safeUrl(d.image))return `<img class="device custom-photo" referrerpolicy="no-referrer" alt="${esc(title(d))}" src="${esc(d.image)}">`
  if(views[d.id])return frontPhoto(d,views[d.id])
  if(!photos[d.id])return `<img class="device placeholder" src="${asset('assets/tiny.svg')}" alt="">`
  const [x,y,w,h,height,path]=photos[d.id]
  const mask='cut-'+d.id+'-'+ ++serial
  return `<svg class="device" viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="${esc(title(d))}"><clipPath id="${mask}"><path d="${path}"/></clipPath><image width="360" height="${height}" href="${asset('assets/devices/'+d.id+'.webp')}" clip-path="url(#${mask})"/></svg>`
}
let serial=0
const badge=d=>`<span class="badge ${d.stock.split(' ')[0].toLowerCase()}">${d.stock}</span>`
const stars=d=>d.count?`<span class="stars" title="${d.count} published rating${d.count===1?'':'s'} out of 10">${icon('Star',15)}${d.score.toFixed(1)}</span>`:''
const mark=id=>button('save:'+id,icon(saved.has(id)?'BookmarkFilled':'Bookmark',17),'mark square '+(saved.has(id)?'selected':''),(saved.has(id)?'Unsave ':'Save ')+title(byId[id]),`aria-pressed="${saved.has(id)}"`)
const compareBtn=id=>button('compare:'+id,icon(compare.includes(id)?'Check':'Plus',16)+(compare.includes(id)?'Added':'Compare'),'compare btn '+(compare.includes(id)?'selected':''),'',`aria-pressed="${compare.includes(id)}"`)
const tint=d=>['violet','blue','rose','aqua','amber','blue'][devices.indexOf(byId[d.id])%6]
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

function card(d){
  return `<article class="card">
    <div class="art ${tint(d)}">${stockIcon(d)}${mark(d.id)}${photo(d)}</div>
    <div class="body">
      <div class="heading">${button('open:'+d.id,esc(title(d)),'device-link')}${stars(d)}</div>
      <div class="specs"><span>${icon('Monitor',16)}${d.screen.length?d.screen[0]+'″ '+(d.panel==='Unknown'?'':esc(d.panel)):'Display TBD'}</span><i></i><span>${icon(d.os==='Windows'?'Laptop':'Smartphone',15)}${d.os}</span>${d.screen.length>1?`<i></i><span>${icon('Rows2',15)}Dual</span>`:''}</div>
      <div class="list-details">${esc(d.chip)} · ${d.form} · ${d.reviews.length} links</div>
      <div class="price"><strong>${price(d.price)}</strong>${compareBtn(d.id)}</div>
    </div>
  </article>`
}
const primaryBrands=['Anbernic','AYN','Retroid','Miyoo','TrimUI','Powkiddy']
const groupOptions={
  Brand:unique(['Anbernic','AYN','Retroid','Miyoo','TrimUI','Powkiddy',...devices.map(d=>d.brand)]),
  Availability:['Announced','In stock','Pre-order','Backorder','Sold out','Check store'],
  'Form factor':['Horizontal','Vertical','Clamshell','Slider','Rotating','Unknown'],
  'Operating system':['Android','Linux','Windows','Other','Unknown'],
  'Screen layout':['Single screen','Dual screen'],
  'Display type':unique([...base.map(d=>d.panel),'Unknown']).sort(),
  'Screen size':['Under 3.5″','3.5″ to 4.4″','4.5″ to 5.4″','5.5″ to 6.4″','6.5″ or more'],
  'Review score':['9 and up','8 and up','7 and up','Any score','Unscored'],
  'Chipset':unique(devices.map(d=>d.chip)).sort()
}
const groupKey={Brand:'brand',Availability:'stock','Form factor':'form','Operating system':'os','Display type':'panel',Chipset:'chip'}
function matches(d,g,v){
  if(groupKey[g])return d[groupKey[g]]===v
  if(g==='Screen layout')return d.screen.length===(v==='Dual screen'?2:1)
  if(!d.screen.length&&['Screen layout','Screen size'].includes(g))return false
  if(g==='Review score')return v==='Unscored'?!d.count:d.count>0 && (v==='Any score'||d.score>=+v[0])
  return groupOptions[g][[3.5,4.5,5.5,6.5,Infinity].findIndex(n=>d.screen[0]<n)]===v
}
function filterItems(){
  const tokens=query.trim().toLowerCase().split(/\s+/).map(normalize)
  return catalog.filter(d=>{
    if(page==='saved'&&!saved.has(d.id))return false
    if(range[0]!==0||range[1]!==600){
      if(!d.price ||d.price<range[0]||(range[1]<600&&d.price>range[1]))return false
    }
    const key=normalize([title(d),d.chip,d.os,d.panel,d.form,d.screen.length===2?'dual screen':''].join(' '))
    return tokens.every(t=>key.includes(t)) && Object.entries(filters).every(([g,options])=>!options.length||options.some(v=>matches(d,g,v)))
  }).sort((a,b)=>({
    'New arrivals':Number(b.id.startsWith('auto-'))-Number(a.id.startsWith('auto-'))||((b.firstSeen||b.checked||'').localeCompare(a.firstSeen||a.checked||'')),
    'Price low to high':(a.price??Infinity)-(b.price??Infinity),
    'Price high to low':(b.price??0)-(a.price??0),
    'Top rated':(b.score??-1)-(a.score??-1)||b.count-a.count,
    'Most reviewed':b.reviews.length-a.reviews.length,
    'Name A–Z':title(a).localeCompare(title(b))
  })[sort]||0)
}
const filterCount=()=>Object.values(filters).flat().length+Number(range[0]!==0||range[1]!==600)
function checks(group,values){
  return `<div class="checklist">${values.map((val,i)=>`<label ${group==='Brand'&&i>=6&&!expanded?'hidden':''}><input type="checkbox" data-filter="${group}" value="${esc(val)}" ${filters[group]?.includes(val)?'checked':''}><span>${esc(val)}</span><small>${catalog.filter(d=>(page!=='saved'||saved.has(d.id))&&matches(d,group,val)).length}</small></label>`).join('')}</div>`
}
function filterPanel(){
  const section=(label,html,open)=>`<details ${open?'open':''}><summary>${label}${icon('ChevronDown',16)}</summary>${html}</details>`
  return `<div class="filter-title">${icon('SlidersHorizontal',19)}<h2>Filters</h2>${button('reset','Reset all','text')}${button('close-filter',icon('X'),'mobile square','Close filters')}</div>
  ${section('Price range',`<div class="range"><div></div>${range.map((v,i)=>`<input type="range" aria-label="${i?'Maximum':'Minimum'} price" min="0" max="600" step="5" value="${v}" data-index="${i}">`).join('')}</div><div class="range-labels"></div>`,true)}
  ${Object.entries(groupOptions).map(([g,a],i)=>section(g,checks(g,a)+(g==='Brand'?button('expand',(expanded?'Show less':'Show all brands')+icon(expanded?'ChevronUp':'ChevronDown',14),'text more'):'') ,i<3||filters[g]?.length)).join('')}
  ${button('close-filter','Show results','btn primary mobile done')}`
}
function rangeDisplay(){
  const r=$('.range')
  if(!r)return
  r.style.setProperty('--min',range[0]/6+'%')
  r.style.setProperty('--max',range[1]/6+'%')
  $('.range-labels').innerHTML=`<span>$${range[0]}</span><span>$${range[1]}${range[1]===600?'+':''}</span>`
}
function renderCatalog(){
  const favorites=page==='saved'
  main.innerHTML=hero(favorites?'Saved Handhelds':handheldsTitle,favorites?'Your shortlist, saved on this browser.':'Discover, compare, and track retro gaming handhelds.',true)+`
  <div class="wrap layout"><div class="shade" data-action="close-filter"></div><aside aria-label="Filters">${filterPanel()}</aside>
  <section class="results"><div class="bar"><h2 aria-live="polite" id="count"></h2>${button('filters',icon('SlidersHorizontal')+'Filters','mobile btn')}
  <div class="right">${favorites||!session?'':button('catalog-changes',icon('Pencil',16),'square manage-btn','Catalog changes')+button('new-device',icon('Plus',17)+'<span>Add handheld</span>','btn primary add-device','Add handheld')}<label class="sort">${icon('ArrowUpDown',16)}<select id="sort" aria-label="Sort handhelds">${['Featured','New arrivals','Top rated','Most reviewed','Price low to high','Price high to low','Name A–Z'].map(s=>option(s,s,sort)).join('')}</select>${icon('ChevronDown',15)}</label>
  <div class="modes">${button('grid',icon('LayoutGrid',18),'square','Grid view')}${button('list',icon('List',19),'square','List view')}</div></div></div>
  <div id="chips"></div><div id="grid"></div></section></div>`
  rangeDisplay()
  results()
}
function empty(message,sub,btn=''){return `<div class="empty">${icon('Gamepad2',40)}<h2>${message}</h2><p>${sub}</p>${btn}</div>`}
function results(){
  if(!$('#grid'))return
  const data=filterItems()
  $('#count').innerHTML=`${data.length} handheld${data.length===1?'':'s'}`
  $('#grid').className='cards '+view
  $('#grid').innerHTML=data.map(card).join('')||(page==='saved'&&!visibleBookmarks(saved,byId)?empty('Your list is empty','Select the bookmark on any handheld to save it here.','<a class="btn" href="#handhelds">Browse handhelds</a>'):empty('No matching handhelds','Try a different search or remove some filters.',button('reset','Clear search and filters','btn')))
  for(let mode of ['grid','list'])$('.modes [data-action="'+mode+'"]').setAttribute('aria-pressed',mode===view)
  $('#chips').innerHTML=Object.entries(filters).flatMap(([g,vals])=>vals.map(v=>button('chip:'+g+':'+esc(v),esc(v)+icon('X',13),'chip','Remove '+v))).join('')
  $('.search').classList.toggle('filled',!!query)
  $('.done').textContent='Show '+data.length+' handhelds'
  $('[data-action="filters"]').innerHTML=icon('SlidersHorizontal',16)+' Filters'+(filterCount()?' ('+filterCount()+')':'')
}


function tray(){
  $('#tray').innerHTML=compare.length?`<div class="tray"><strong>${compare.length} / 3</strong>${compare.map(id=>button('compare:'+id,photo(get(id))+icon('X',14),'mini','Remove '+title(get(id)))).join('')}
  ${button('clear-compare','Clear','text')}${button('show-compare','Compare '+icon('ArrowRight',16),'btn primary','',compare.length<2?'disabled title="Select at least two devices"':'')}</div>`:''
}
function dialog(html,view='',id=null){
  openId=id
  modal.dataset.view=view
  modal.className=view==='comparison'?'wide':''
  modal.innerHTML=button('close',icon('X',20),'square close','Close')+html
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
      ${rated.map(r=>link(r.url,`<span>${esc(sourcesById(r.source).name)}</span><b>${r.score}/10</b>${icon('ArrowUpRight',13)}`)).join('')}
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
  overall:'TinyThumbs index · 50% CPU, 50% GPU',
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
  const items=compare.map(get)
  const row=(heading,fn)=>`<tr><th scope="row">${heading}</th>${items.map(d=>`<td>${fn(d)}</td>`).join('')}</tr>`
  dialog(`<div class="pad"><h2 id="dialogTitle">Compare handhelds</h2><div class="scroller"><table><thead><tr><th></th>${items.map(d=>`<th>${photo(d)}${button('open:'+d.id,esc(title(d)),'text')}</th>`).join('')}</tr></thead><tbody>
  ${row('Price',d=>consolePrice(d.price))}${row('Availability',badge)}${row('Rating',ratingBreakdown)}
  ${row('Screen',d=>display(d)+' '+d.panel)}${row('OS',d=>d.os)}${row('Form',d=>d.form)}${row('Chipset<br>'+button('chart','Benchmarks ↓','text'),d=>esc(d.chip))}
  ${row('Store',d=>link(d.url,storeName(d)+icon('ArrowUpRight',14),'text'))}</tbody></table></div>
  <section class="bench" tabindex="-1" aria-labelledby="chip-title">${benchmarkChart(items)}</section></div>`,'comparison')
}
function detail(id){
  const d=get(id)
  const item=r=>`<div class="review">${link(r.url,icon(r.url.includes('youtube.com')?'Monitor':'BookOpen')+`<div><strong>${esc(sourcesById(r.source).name)}</strong><small>${esc(r.kind|| (r.url.includes('youtube.com')?'Video':'Review'))}</small></div>`+`<b>${r.score==null?'':r.score+'/10'}</b>`+icon('ArrowUpRight',16))}${session&&r.manual?button('delete-review:'+personal.findIndex(p=>p.url===r.url&&p.device===id),icon('Trash2',16),'square','Remove review'):''}</div>`
  dialog(`<div class="art big ${tint(d)}">${badge(d)}${photo(d)}</div><div class="pad">
  <div class="heading"><h2 id="dialogTitle">${esc(title(d))}</h2>${mark(id)}</div>
  <div class="detail-rating">${ratingBreakdown(d)}<span class="muted">${d.reviews.length} source link${d.reviews.length===1?'':'s'}</span></div>
  <dl>${[['Screen',display(d)+(d.panel==='Unknown'?'':' '+d.panel)],['Operating system',d.os],['Chipset',d.chip],['Form factor',d.form]].map(([l,v])=>`<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <div class="row buy">${link(d.url,(d.price?'From '+consolePrice(d.price)+' · ':'')+storeName(d)+icon('ArrowUpRight',16),'btn primary')}${compareBtn(id)}</div>
  <p class="hint">${d.manual?'Catalog update · Saved':d.announcement?'Announcement · Published':offers[id]?'Store updated':'Store snapshot from'} ${date(d.checked)}. ${d.announcement?'Specifications are pending confirmation.':'USD prices and availability vary by configuration and region.'}</p>
  ${session?`<div class="device-tools">${button('edit-device:'+id,icon('Pencil',15)+'Edit handheld','text')}${button('remove-device:'+id,icon('Trash2',15)+'Remove','text')}</div>`:''}
  <div class="heading"><h3>Reviews &amp; guides</h3>${session?button('add-review:'+id,icon('Plus',15)+'Add review','text'):''}</div>
  <p class="hint">${d.count?'Average of numeric ratings on a 10-point scale. Each scored link counts once.':'No numeric ratings from your enabled sources.'} ${button('rating:'+id,'Refresh scores','text')}</p>
  <div class="reviews">${d.reviews.map(item).join('')}</div>
  <div class="row end"><a href="#sources" class="text">Sources</a>${d.screen.length===2?'<a href="#dual" class="text">Dual-screen apps</a>':''}</div></div>`,'detail',id)
}
function reviewForm(id){
  if(!active().length){toast('Enable a source before adding a review.');return}
  dialog(`<form id="review" class="pad" data-device="${id}"><h2 id="dialogTitle">Add a review</h2><p>${esc(title(byId[id]))}</p>
  <label>Source<select name="source">${active().map(s=>option(s.id,s.name)).join('')}</select></label>
  <label>Review or video URL<input name="url" type="url" placeholder="https://…" required></label>
  <div class="row"><label>Published score<input type="number" min="0" step="any" name="score" placeholder="Optional"></label><label>Out of<input type="number" step="any" min="0.01" value="10" name="total" required></label></div>
  <p class="hint">Leave the score empty to look for a published rating automatically. Unscored reviews are linked and excluded from the average.</p>
  <div class="row end">${button('open:'+id,'Cancel','btn')}<button class="btn primary">Save review</button></div></form>`)
}
function panels(values,current,action){
  return `<div class="tabs">${values.map(v=>button(action+':'+v,esc(v),'btn'+(v===current?' selected':''),'',`aria-pressed="${v===current}"`)).join('')}</div>`
}
function dual(){
  const dualDevices=catalog.filter(d=>d.screen.length>1)
  main.innerHTML=hero('Dual Screen','Explore dual-screen handhelds and companion apps for the AYN Thor and Retroid Pocket Duo.')+`<div class="wrap section">
  <div class="bar"><h2>Dual-screen handhelds</h2></div><div class="cards duo">${dualDevices.map(card).join('')}</div>
  <div class="bar"><h2>Apps &amp; companions</h2></div>${panels(['All',...unique(apps.map(a=>a[1]))],appType,'app-type')}
  <div class="cards duo">${apps.filter(a=>appType==='All'||a[1]===appType).map(([name,type,repo,desc])=>link('https://github.com/'+repo,`<div class="heading"><small>${type}</small>${icon('ArrowUpRight')}</div><h3>${name}</h3><p>${desc}</p><span>github.com/${repo.split('/')[0]}</span>`,'panel repo')).join('')}</div>
  <p>Check each repository for supported devices, required firmware, and setup steps.</p></div>`
}
function community(){
  const a=articles().filter(item=>(topic==='All'||item.category===topic)&&(!newsSource||item.source===newsSource))
  const highlights=topic!=='All'||newsSource?[]:['Announcements','Features'].map(type=>
    a.find(item=>item.category===type && /handheld|firmware|retroarch|muos|anbernic|retroid|ayn\b|emulat|mangmi|pocket|powkiddy|miyoo|gammaos/i.test(item.title))
  ).filter(Boolean)
  main.innerHTML=hero('Community Feed','New hardware, software updates, reviews, and guides from your sources.')+`<div class="wrap section">
  ${highlights.length?`<div class="highlights">${highlights.map((item,i)=>link(item.url,`
    <div class="heading"><span>${icon(i?'Cpu':'Radio',17)} ${item.category}</span>${icon('ArrowUpRight')}</div>
    <h3>${esc(item.title)}</h3><small>${esc(sourcesById(item.source).name)} · ${date(item.date)}</small>`,'panel highlight')).join('')}</div>`:''}
  <div class="bar"><h2>Latest stories</h2><div class="right"><a href="#sources" class="text">Sources</a>${button('refresh',icon('RefreshCw',16)+(refreshing?'Checking…':'Refresh'),'btn','',refreshing?'disabled':'')}</div></div>
  <div class="news-filters">${panels(['All','Announcements','Features','Reviews','Guides','Community'],topic,'topic')}<select id="publisher" aria-label="Filter by source"><option value="">All sources</option>${active().map(s=>option(s.id,s.name,newsSource)).join('')}</select></div>
  <div class="news">${a.map(item=>link(item.url,`<div class="story-icon">${icon(({Announcements:'Radio',Features:'Cpu',Reviews:'Star',Guides:'BookOpen'})[item.category]||'Newspaper',22)}</div>
  <div><small>${esc(sourcesById(item.source).name)} · ${date(item.date)}</small><h3>${esc(item.title)}</h3></div><span class="tag">${item.category}</span>${icon('ArrowUpRight',18)}`,'story')).join('')||empty('No stories here','Try another topic or enable a source with a feed.','<a class="text" href="#sources">Sources</a>')}</div></div>`
}
function sourcePage(){
  main.innerHTML=hero('Sources',session?'Manage the publishers that contribute to reviews, scores, and community news.':'Publishers and channels that contribute to reviews, scores, and community news.')+`<div class="wrap section source-wrap">
  <div class="bar"><h2>${active().length} of ${sources.length} enabled</h2><div class="right">${button('refresh',icon('RefreshCw',16)+(refreshing?'Checking…':'Refresh'),'btn','',refreshing?'disabled':'')}${session?button('add',icon('Plus')+'Add source','btn primary'):''}</div></div>
  <div class="news">${sources.map(s=>{
    const n=devices.flatMap(d=>d.reviews).concat(personal).filter(r=>r.source===s.id).length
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

  const response=await fetch('/api/'+type+'?'+new URLSearchParams({[type==='stock'?'host':'url']:value}),{headers:{'X-TinyThumbs':'1'}})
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
    for(const a of [...items,...((feeds[s.id]?.address===address?feeds[s.id].items:null)||bundled||[])]){
      if(!seen.has(a.url))seen.set(a.url,a)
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
  return catalogView(modal.dataset.view,openId,byId,compare)
}
function updateReadingView(){
  if(!modal.open)return
  const view=readingView()
  if(view==='defer')return
  if(view==='dismiss'){
    modal.close()
    toast('A handheld you were viewing is no longer listed.')
    return
  }
  const top=modal.scrollTop,left=modal.querySelector('.scroller')?.scrollLeft
  const expanded=new Set([...modal.querySelectorAll('.rated[aria-expanded="true"]')].map(b=>b.dataset.action))
  const focus=document.activeElement
  const action=focus?.dataset.action,href=focus?.getAttribute('href')
  if(view==='comparison')comparison()
  else detail(openId)
  for(const b of modal.querySelectorAll('.rated'))if(expanded.has(b.dataset.action))toggleScores(b)
  modal.scrollTop=top
  if(left)modal.querySelector('.scroller').scrollLeft=left
  const target=[...modal.querySelectorAll('button,a')].find(el=>
    (action&&el.dataset.action===action)||(href&&el.getAttribute('href')===href))
  const restoreFocus=target||modal.querySelector('.close')
  restoreFocus.focus({preventScroll:true})
}
function updatePage(){
  rebuild()
  $('.saved b').textContent=visibleBookmarks(saved,byId)
  if(page==='community')community()
  else if(page==='sources')sourcePage()
  else if(page==='dual')dual()
  else if($('#grid')){
    results()
    if(!document.body.classList.contains('filter-open')){
      const expandedGroups=Array.from(document.querySelectorAll('aside details'),el=>el.open)
      $('aside').innerHTML=filterPanel()
      document.querySelectorAll('aside details').forEach((el,i)=>el.open=expandedGroups[i])
      rangeDisplay()
    }
  }
  tray()
  updateReadingView()
}
async function refresh(explicit=false){
  if(refreshing)return
  refreshing=true
  if(explicit){updatePage();await checkLive()}
  const updated=await loadSnapshot()
  const targets=active().filter(s=>explicit||updated||!feeds[s.id]?.checked||Date.now()-Date.parse(feeds[s.id].checked)>900000)
  const checks=await Promise.all(targets.map(syncSource))
  refreshing=false
  if(updated||targets.length||explicit)updatePage()
  if(!local)$('#fresh').textContent=current.updated?'USD · Last sync '+date(current.updated):'USD · Catalog snapshot '+date(initial)
  if(explicit)toast(targets.length?`Updated ${checks.filter(Boolean).length} of ${targets.length} feeds. Saved links are kept.`:'No enabled sources.')
}
let checkingStores=false
async function stock(){
  if(!local||checkingStores)return
  checkingStores=true
  const stores=unique(devices.map(storeName))
  const checked=read('storeChecks',{})
  const pending=stores.filter(h=>!checked[h]||Date.now()-checked[h]>3600000)
  for(const [index,h] of pending.entries()){
    if(index)await new Promise(resolve=>setTimeout(resolve,12000))
    try{
      const data=await api('stock',h)
      if(!Object.keys(data).length)continue
      const changed=Object.entries(data).some(([id,v])=>get(id)?.price!==v.price||get(id)?.stock!==v.stock)
      Object.assign(offers,data);checked[h]=Date.now()
      save('stock',offers); save('storeChecks',checked)
      if(changed)updatePage()
      else rebuild()
      document.querySelectorAll('[data-filter="Availability"]').forEach(el=>{
        el.parentElement.querySelector('small').textContent=catalog.filter(d=>(page!=='saved'||saved.has(d.id))&&d.stock===el.value).length
      })
    }catch{ /* Keep the dated store snapshot if this shop is unavailable. */ }
  }
  checkingStores=false
  $('#fresh').textContent=`Prices in USD · Inventory checked ${date(initial)}${Object.keys(offers).length?' · '+Object.keys(offers).length+' listings refreshed':''}`
}

function deviceForm(id){
  const d=get(id)||{screen:[],stock:'Check store',form:'Unknown',os:'Unknown',panel:'Unknown'}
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
  const fields=new FormData(form),value=k=>fields.get(k).trim()
  const old=get(form.dataset.id)
  const name=value('name'),brand=value('brand'),chip=value('chip')||'Unknown'
  if(!name||!brand||!normalize(brand+name))return toast('Please enter a brand and model.')
  if(value('bottom')&&!value('screen'))return toast('Add the main screen size first.')
  if(value('image')&&!safeUrl(value('image')))return toast('Enter an HTTPS image URL.')
  const match=[...devices,...hiddenDevices].find(d=>d.id!==old?.id&&deviceKey(d)===normalize(brand+name))
  if(match)return toast('That model already exists. Check removed handhelds under Catalog changes.')
  const id=old?.id||'custom-'+crypto.randomUUID()
  const d={id,name,brand,chip,image:safeUrl(value('image')),url,price:+value('price')||null,
    stock:value('stock'),os:value('os'),form:value('form'),panel:value('panel'),
    screen:[value('screen'),value('bottom')].filter(Boolean).map(Number),checked:new Date().toISOString(),manual:true,
    reviews:byId[id]?.reviews||[]}
  changes.edits=changes.edits.filter(item=>item.id!==id).concat(d)
  if(!old){clear();sort='Featured'}
  await publish(old?'Edit a handheld':'Add a handheld')
}
function manage(){
  const changed=changes.edits.filter(d=>!changes.removed.includes(d.id))
  const rows=(items,action,label)=>items.map(d=>`<div class="change-row"><span>${esc(title(d))}</span>${button(action+':'+d.id,label,'text')}</div>`).join('')
  dialog(`<div class="pad"><h2 id="dialogTitle">Catalog changes</h2>
    <p class="hint">Your changes publish to the shared catalog. Restore a removed handheld to make it visible to everyone again.</p>
    <h3>Removed handhelds</h3>${rows(hiddenDevices,'recover','Restore')||'<p class="hint">None removed.</p>'}
    <h3>Added or edited</h3>${rows(changed,'edit-device','Edit')||'<p class="hint">No personal edits yet.</p>'}
    <div class="row end">${button('export-devices',icon('Download',16)+'Export changes','btn')}${button('new-device','Add handheld','primary btn')}</div>
  </div>`)
}

let importing
document.addEventListener('submit',async e=>{
  if(e.target.id==='github-registration')return
  e.preventDefault()
  if(!session||pending)return
  const form=e.target, fields=new FormData(form),url=safeUrl(fields.get('url'))
  if(!url)return toast('Enter a public HTTPS address.')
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
    if(await publish('Add a handheld review')){
      detail(device)
      if(score==null&&await rate(url))updatePage()
    }
  }
})
document.addEventListener('input',e=>{
  const el=e.target
  if(el.id==='search'){query=el.value;results()}
  if(el.type==='range'){
    const i=+el.dataset.index
    range[i]=i?Math.max(+el.value,range[0]+5):Math.min(+el.value,range[1]-5)
    el.value=range[i]; rangeDisplay();results()
  }
})
document.addEventListener('change',async e=>{
  const el=e.target
  if(el.id==='sort'){sort=el.value;results()}
  if(el.id==='publisher'){newsSource=el.value;community()}
  if(el.dataset.filter){
    const group=el.dataset.filter,values=filters[group]??=[]
    filters[group]=el.checked?[...values,el.value]:values.filter(x=>x!==el.value)
    results()
  }
  if(el.id==='file'&&el.files.length){
    try{
      const file=el.files[0]
      if(file.size>500000)throw Error()
      importing=sourceList(JSON.parse(await file.text()))
      confirmChange('Import sources?','Replace the public source list with '+importing.length+' saved sources?','do-import','Import')
    }catch{toast('Choose a valid TinyThumbs source list (.json).')}
    el.value=''
  }
})
function clear(){filters={};range=[0,600];query='';expanded=false}
function exportSources(list=sources,filename='tinythumbs-sources.json'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(list,null,2)],{type:'application/json'}))
  a.download=filename;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-action]')
  if(!el){
    const a=e.target.closest('a[href^="#"]')
    if(a){modal.close();if(a.hash===location.hash){clear();render();window.scrollTo(0,0)}}
    return
  }
  const [act,id,val]=el.dataset.action.split(':'),s=sourcesById(id)
  if(pending)return
  if(!session&&['new-device','catalog-changes','edit-device','remove-device','hide','recover','export-devices','add-review','delete-review','toggle','add','edit','remove','delete','import','do-import','restore','defaults'].includes(act))return
  switch(act){
    case 'login':if(!session){modal.close();await signIn()}break
    case 'logout':await signOut();break
    case 'new-device':deviceForm();break
    case 'catalog-changes':manage();break
    case 'edit-device':deviceForm(id);break
    case 'remove-device':confirmChange('Remove '+title(get(id))+'?', 'This removes the handheld for all visitors, including after automatic updates. You can restore it in Catalog changes.','hide:'+id,'Remove handheld');break
    case 'hide':
      changes.removed.push(id)
      if(await publish('Remove a handheld')){saved.delete(id);save('saved',[...saved]);header()}
      break
    case 'recover':
      changes.removed=changes.removed.filter(k=>k!==id)
      clear();await publish('Restore a handheld');break
    case 'export-devices':exportSources(sharedState(),'overrides.json');break
    case 'theme':theme=theme==='dark'?'light':'dark';save('theme',theme);header();break
    case 'grid':case 'list':view=act;save('view',view);results();break
    case 'filters':document.body.classList.add('filter-open');$('.mobile.done').focus({preventScroll:true});break
    case 'close-filter':document.body.classList.remove('filter-open');break
    case 'reset':clear();renderCatalog();break
    case 'clear-search':query='';$('#search').value='';results();$('#search').focus();break
    case 'chip':filters[id]=filters[id].filter(v=>v!==el.dataset.action.split(':').slice(2).join(':'));renderCatalog();break
    case 'expand':expanded=!expanded;$('aside').innerHTML=filterPanel();rangeDisplay();break
    case 'open':detail(id);break
    case 'save':
      saved.has(id)?saved.delete(id):saved.add(id)
      save('saved',[...saved]);header()
      if(page==='saved')results()
      else document.querySelectorAll('[data-action="save:'+id+'"]').forEach(b=>b.outerHTML=mark(id))
      if(modal.open)modal.querySelector('.mark').outerHTML=mark(id)
      break
    case 'compare':
      if(compare.includes(id))compare=compare.filter(k=>k!==id)
      else if(compare.length===3)return toast('Choose up to three handhelds. Remove one to make room.')
      else compare.push(id)
      document.querySelectorAll('[data-action="compare:'+id+'"].compare').forEach(b=>b.outerHTML=compareBtn(id))
      tray();break
    case 'show-compare':metric='overall';comparison();break
    case 'rated':toggleScores(el);break
    case 'chart':$('.bench').focus({preventScroll:true});$('.bench').scrollIntoView({block:'start'});break
    case 'metric':
      if(!Object.hasOwn(metrics,id))break
      metric=id
      $('.bench').innerHTML=benchmarkChart(compare.map(get))
      $('.bench [aria-pressed="true"]').focus({preventScroll:true})
      break
    case 'clear-compare':compare=[];render();break
    case 'close':modal.close();break
    case 'rating':{
      const links=get(id).reviews.filter(r=>!r.manual&&!r.url.includes('youtube.com'))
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
    case 'topic':topic=id;community();break
    case 'app-type':appType=id;dual();break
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
  if(e.key==='/'&&$('#search')&&!modal.open&&!['INPUT','SELECT'].includes(e.target.tagName)){
    e.preventDefault();$('#search').focus()
  }
})
function render(){
  document.body.classList.toggle('owner',Boolean(session))
  if(admin){
    $('#access').hidden=Boolean(session)
    $('#workspace').hidden=!session
    if(!session)document.title='TinyThumbs · Owner sign-in'
  }
  header();tray()
  if(page==='dual')dual()
  else if(page==='community')community()
  else if(page==='sources')sourcePage()
  else renderCatalog()
}
function route(){
  const where=location.hash.slice(1)
  page=['saved',...navItems.map(n=>n[0])].includes(where)?where:'handhelds'
  document.title='TinyThumbs · '+(page==='handhelds'?handheldsTitle:navItems.find(n=>n[0]===page)?.[2]||'Saved')
  modal.close();document.body.classList.remove('filter-open');clear();render();window.scrollTo(0,0)
}
window.addEventListener('hashchange',route)
rebuild();route()
if(admin)signIn(true)
$('#fresh').textContent='Prices in USD · Inventory checked '+date(initial)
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
      applyShared(next)
      if(!active().some(s=>s.id===newsSource))newsSource=''
      for(const id of Object.keys(feeds)){
        const s=sourcesById(id)
        if(!s||!s.active||feeds[id].address!==(s.feed||s.url))delete feeds[id]
      }
    }
    live=row||null
    if(!previousFeeds||JSON.stringify(previousSources)!==JSON.stringify(sources)||
      JSON.stringify(previousFeeds)!==JSON.stringify(live?.feeds)){
      await Promise.all(active().map(syncSource))
    }
    updatePage()
  }catch{ /* The static catalog and scheduled feed remain available offline. */ }
  finally{checkingLive=false}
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
