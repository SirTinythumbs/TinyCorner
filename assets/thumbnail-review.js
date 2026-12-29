import {frontViews} from './front-views.js?v=photos7'
import {cardArtwork} from './backdrops.js?v=photos6'
import {icon} from './icons.js?v=w64m'
import {normalize,safeUrl} from '../lib.js'

// Keep the current batch together even when the catalog order changes.
const updated=new Set(['powkiddy-v90s','retroid-pocket-flip-2'])
const $=selector=>document.querySelector(selector)
const modal=$('dialog'),grid=$('.review-grid'),search=$('input')
const title=d=>d.brand+' '+d.name
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')

function status(message,error=false){
  for(const el of document.querySelectorAll('output')){
    el.textContent=message
    el.classList.toggle('error',error)
  }
}
async function json(url,options){
  const r=await fetch(url,{cache:'no-store',...options})
  if(!r.ok)throw Error('Unavailable')
  return r.json()
}
const review=(query='',method='GET')=>json('/api/thumbnail-review'+query,{
  method,headers:{'X-Tinythumbs':'1'}
})

async function start(){
  const [photos,credits,{devices,marked:list}]=await Promise.all([
    json('data/photos.json'),json('data/credits.json'),review()
  ])
  const views=frontViews(photos,path=>new URL(path,location.href).href)
  const artwork=cardArtwork(views)
  let marked=new Set(list),filter='all',visible=[],sequence=[],index=0
  const cards=new Map()
  const pending=new Set()
  const art=d=>`data-photo="${esc(d.id)}" style="${artwork(d.id,safeUrl(d.image))}"`
  const image=d=>safeUrl(d.image)
    ?`<img class="device custom-photo" alt="${esc(title(d))}" src="${esc(d.image)}" referrerpolicy="no-referrer">`
    :views[d.id].render(esc(title(d)))

  function showMark(button,d){
    const flagged=marked.has(d.id)
    button.disabled=pending.has(d.id)
    if(button.getAttribute('aria-pressed')===String(flagged)&&button.dataset.id===d.id)return
    button.dataset.id=d.id
    button.setAttribute('aria-pressed',String(flagged))
    button.setAttribute('aria-label',(flagged?'Unmark ':'Mark for redo ')+title(d))
    button.innerHTML=flagged?icon('Check',16)+'Marked · Undo':icon('RefreshCw',16)+'Needs redo'
  }
  function sync(){
    const q=normalize(search.value)
    visible=devices.filter(d=>{
      const match=filter==='all'||(filter==='updated'?updated:marked).has(d.id)
      const card=cards.get(d.id)
      card.hidden=!match||!normalize(title(d)).includes(q)
      showMark(card.querySelector('.redo'),d)
      return !card.hidden
    })
    if(modal.open)showMark($('#toggle'),sequence[index])
    $('[data-show=redo] b').textContent=marked.size
    $('#empty').hidden=visible.length>0
    $('#empty').textContent=q?'No matching handhelds.':'No thumbnails marked for a redo.'
  }
  async function toggle(d){
    if(pending.has(d.id))return
    pending.add(d.id)
    const redo=marked.has(d.id)?'0':'1'
    status('Saving…')
    sync()
    try{
      const saved=await review('?'+new URLSearchParams({id:d.id,redo}),'PUT')
      if(saved.marked.includes(d.id))marked.add(d.id)
      else marked.delete(d.id)
      status('Saved to thumbnail-redo.json')
    }catch{
      status('Could not save. Check the local server and try again.',true)
    }finally{
      pending.delete(d.id)
      sync()
    }
  }
  function preview(i){
    index=i
    const d=sequence[i]
    $('#name').textContent=title(d)+' · '+(i+1)+' / '+sequence.length
    $('#preview').innerHTML=`<div class="art" ${art(d)}>${image(d)}</div>`
    showMark($('#toggle'),d)
    $('#prev').disabled=i===0
    $('#next').disabled=i===sequence.length-1
    if(!modal.open)modal.showModal()
  }

  devices.sort((a,b)=>Number(updated.has(b.id))-Number(updated.has(a.id)))
  for(const d of devices){
    const card=document.createElement('article')
    card.className='card'
    card.innerHTML=`<button class="art" ${art(d)} aria-label="Enlarge ${esc(title(d))}">
      ${image(d)}<span class="square expand">${icon('Expand',16)}</span></button>
      <h2>${esc(title(d))}</h2>
      <div class="controls"><a class="text source" target="_blank" rel="noreferrer">Source image</a>
      <button class="btn redo"></button></div>`
    card.querySelector('a').href=safeUrl(d.image)||safeUrl(credits[d.id])
    card.querySelector('.redo').onclick=()=>toggle(d)
    card.querySelector('.art').onclick=()=>{
      sequence=visible
      preview(sequence.indexOf(d))
    }
    cards.set(d.id,card)
    grid.append(card)
  }
  $('.search').insertAdjacentHTML('afterbegin',icon('Search'))
  $('[data-show=all] b').textContent=devices.length
  $('[data-show=updated] b').textContent=devices.filter(d=>updated.has(d.id)).length
  search.oninput=()=>{sync();window.scrollTo(0,0)}
  const filters=document.querySelectorAll('[data-show]')
  function selectFilter(){
    filter=['#updated','#redo'].includes(location.hash)?location.hash.slice(1):'all'
    for(const b of filters)b.setAttribute('aria-pressed',String(b.dataset.show===filter))
    sync()
    window.scrollTo(0,0)
  }
  for(const button of filters)button.onclick=()=>{location.hash=button.dataset.show}
  window.onhashchange=selectFilter
  $('#toggle').onclick=()=>toggle(sequence[index])
  $('#prev').onclick=()=>preview(index-1)
  $('#next').onclick=()=>preview(index+1)
  $('.close').innerHTML=icon('Close',16)
  $('.close').onclick=()=>modal.close()
  modal.onkeydown=e=>{
    if(e.key==='ArrowLeft')$('#prev').click()
    if(e.key==='ArrowRight')$('#next').click()
  }
  selectFilter()
  status('Flags save locally to thumbnail-redo.json')
}
start().catch(()=>status('Could not load the review. Check the local server and reload.',true))
