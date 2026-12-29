import {safeUrl,youtubeId} from '../lib.js?v=reader1'
import {apikey} from '../live.js?v=3'
import {icon,sprite} from './icons.js?v=contact1'

export const viewerId=url=>youtubeId(url)?'player':'reader'

export function videoUrl(url,play=false,position,origin){
  const id=youtubeId(url)
  if(!id)return ''
  const source=new URL(url)
  const stamp=source.searchParams.get('t')||source.searchParams.get('start')||source.hash.match(/^#t=(.*)$/)?.[1]
  const match=stamp?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
  const seconds=match&&3600*(+match[1]||0)+60*(+match[2]||0)+(+match[3]||0)
  const start=Number.isFinite(position)&&position>=0?Math.floor(position):seconds
  const target=new URL('https://www.youtube.com/embed/'+id)
  target.searchParams.set('playsinline','1')
  if(play)target.searchParams.set('autoplay','1')
  if(Number.isSafeInteger(start)&&start>0)target.searchParams.set('start',String(start))
  if(origin){
    target.searchParams.set('enablejsapi','1')
    target.searchParams.set('origin',origin)
  }
  return target.href
}

export function readerLink(value,base){
  if(!value?.trim())return ''
  try{return safeUrl(new URL(value,base).href)}catch{return ''}
}

const element=(tag,cl='',text='')=>{
  const el=document.createElement(tag)
  el.className=cl
  el.textContent=text
  return el
}
function external(url,label,cl){
  const link=element('a',cl,label)
  link.href=url
  link.target='_blank'
  link.rel='noopener noreferrer'
  return link
}

// Parse in an inert template. Rebuild the reading view from text and a small
// set of formatting elements. Never mount publisher markup or attributes.
export function articleContent(html,url){
  const doc=document.createElement('template')
  doc.innerHTML=html
  const root=doc.content
  root.querySelectorAll('script,style,template,noscript,svg,nav,aside,footer,form,button,iframe,video,audio,object,embed,[hidden],[aria-hidden="true"],.comments,#comments,.share,.related-posts,.social-share,.advertisement,.ad-container,.newsletter').forEach(el=>el.remove())
  const story=root.querySelector('[itemprop="articleBody"],.entry-content,.post-content,.article-body,.article-content,.gh-content,.wp-block-post-content,#readme .markdown-body')||
    root.querySelector('article')||root.querySelector('main')
  if(!story)return
  const output=element('div','reader-copy')
  const tags=new Set('p br blockquote strong b em i code pre ul ol li h2 h3 h4 figure figcaption hr table thead tbody tr th td sub sup s'.split(' '))
  function copy(node,parent){
    if(node.nodeType===3){parent.append(node.data);return}
    const tag=node.localName
    if(!tag||tag==='h1')return
    if(tag==='img'){
      const src=readerLink(node.getAttribute('data-src')||node.getAttribute('src'),url)
      if(!src||node.getAttribute('width')==='1'||node.getAttribute('height')==='1')return
      const img=element('img')
      img.alt=node.getAttribute('alt')||''
      const width=Number(node.getAttribute('width')),height=Number(node.getAttribute('height'))
      if(width>0&&height>0&&width<=16000&&height<=16000){
        img.width=width
        img.height=height
      }
      img.referrerPolicy='no-referrer'
      img.loading='lazy'
      img.onerror=()=>img.remove()
      img.src=src
      parent.append(img)
      return
    }
    let next=parent
    if(tag==='a'){
      const href=readerLink(node.getAttribute('href'),url)
      if(href)next=external(href,'','')
    }else if(tags.has(tag))next=element(tag)
    if(next!==parent)parent.append(next)
    for(const child of node.childNodes)copy(child,next)
  }
  copy(story,output)
  if(output.textContent.trim().length>60)return output
}

export function viewerTab(id,item){
  const url=safeUrl(item?.url)
  if(!url||viewerId(url)!==id)return
  const text=(v,len)=>typeof v==='string'?v.slice(0,len):''
  const domain=new URL(url).hostname.replace(/^www\./,'')
  return {url,title:text(item.title,300)||domain,publisher:text(item.publisher,90)||domain,
    summary:text(item.summary,600),date:text(item.date,40),
    top:Number.isFinite(item.top)&&item.top>0?item.top:0}
}

export function savedVideo(saved){
  // Older sessions stored multiple videos. Keep only the selected one.
  const previous=Array.isArray(saved.tabs)?saved.tabs:[]
  const active=Number.isInteger(saved.active)?previous[saved.active]:null
  const item=viewerTab('player',saved.video??active??previous[0])
  const position=saved.video?.position
  if(item&&Number.isFinite(position)&&position>=0)item.position=position
  return item
}

let youtubeReady
function loadYoutube(){
  if(window.YT?.Player)return Promise.resolve(window.YT)
  if(!youtubeReady)youtubeReady=new Promise(resolve=>{
    const script=document.createElement('script')
    window.onYouTubeIframeAPIReady=()=>resolve(window.YT)
    script.src='https://www.youtube.com/iframe_api'
    script.onerror=()=>{youtubeReady=null;resolve(null)}
    document.head.append(script)
  })
  return youtubeReady
}

// A freshly cued embed often reports zero before the visitor presses play.
// Retain the previous position through another refresh in that state.
export function playbackPosition(previous,state,time){
  if(state===0)return 0
  if((state===1||state===2)&&Number.isFinite(time)&&time>=0)return time
  return previous
}

// Different links to the same video share a single bookmark. Separate keys
// let multiple browser tabs update different videos without losing progress.
export function videoProgress(storage=()=>localStorage){
  const fallback=new Map()
  const key=id=>'tt.video.'+id
  function save(url,seconds){
    const id=youtubeId(url)
    if(!id||!Number.isFinite(seconds)||seconds<0)return
    try{
      storage().setItem(key(id),String(seconds))
      fallback.delete(id)
    }catch{fallback.set(id,seconds)}
  }
  function restore(item){
    const id=youtubeId(item.url)
    if(!id)return
    if(fallback.has(id))return fallback.get(id)
    try{
      const raw=storage().getItem(key(id))
      if(raw?.trim()&&Number.isFinite(+raw)&&+raw>=0)return +raw
    }catch{ /* Use the current window's snapshot if storage is unavailable. */ }
    // Import positions saved by the previous, refresh-only player.
    if(item.position!=null)save(item.url,item.position)
    return item.position
  }
  return {save,restore}
}

const progress=videoProgress()

function createPlayer(panel,caption,compact,saved){
  let current,player,timer
  function remember(){
    if(!player?.getPlayerState||!player.getCurrentTime||!current)return
    const position=playbackPosition(current.position,player.getPlayerState(),player.getCurrentTime())
    if(position===current.position)return
    current.position=position
    progress.save(current.url,position)
  }
  function visibilityChanged(){
    if(document.hidden)remember()
  }
  function dispose(){
    remember()
    clearInterval(timer)
    document.removeEventListener('visibilitychange',visibilityChanged)
    const old=player
    player=null
    old?.destroy()
  }
  function show(item,autoplay){
    dispose()
    current=item
    caption.hidden=compact.hidden=!item
    if(!item){
      panel.innerHTML='<div class="viewer-empty">Choose a video from <a class="text" href="#community">Community</a>.</div>'
      return
    }
    item.position=progress.restore(item)
    caption.href=compact.href=item.url
    const video=element('iframe')
    video.title=item.title
    video.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
    video.allowFullscreen=true
    video.referrerPolicy='strict-origin'
    video.src=videoUrl(item.url,autoplay,item.position,location.origin)
    panel.replaceChildren(video)
    // Playback still works if a content blocker prevents API access.
    loadYoutube().then(api=>{
      if(!api?.Player||!video.isConnected||current!==item)return
      player=new api.Player(video,{events:{onStateChange(event){
        if(event.target===player)remember()
      }}})
      timer=setInterval(remember,5000)
      document.addEventListener('visibilitychange',visibilityChanged)
    })
  }
  show(savedVideo(saved),false)
  return {
    visit(row){
      const item=viewerTab('player',row)
      if(item)show(item,true)
    },
    snapshot(){remember();return {video:current}},
    dispose,
    render(){},refresh(){}
  }
}

export function createViewer(id,pane,saved,{close,local}){
  const player=id==='player',frame=pane.closest('.window')
  const openLabel=player?'Open video in new browser tab':'Open article in new browser tab'
  function popout(){
    const a=external('','', 'viewer-popout square')
    a.title=openLabel
    a.setAttribute('aria-label',openLabel)
    a.innerHTML=icon('ArrowUpRight',16)
    a.draggable=false
    return a
  }
  const caption=popout(),compact=popout()
  frame.querySelector('.caption-buttons').prepend(caption)
  const panel=element('div','viewer-content')
  if(player){
    frame.querySelector('.statusbar').append(compact)
    pane.append(panel)
    return createPlayer(panel,caption,compact,saved)
  }

  const tabs=[]
  const toolbar=element('div','viewer-bar')
  const strip=element('div','viewer-tabs')
  strip.setAttribute('role','tablist')
  strip.setAttribute('aria-label','Reader tabs')
  toolbar.append(strip,compact)
  panel.setAttribute('role','tabpanel')
  panel.tabIndex=0
  pane.append(toolbar,panel)
  let current,serial=0
  function remember(){
    if(current&&current.loaded&&!current.restore&&panel.clientHeight)current.item.top=panel.scrollTop
  }
  panel.addEventListener('scroll',remember)
  function reveal(){
    if(!current||!panel.clientHeight)return
    const tab=current.button.parentElement
    if(tab.offsetLeft<strip.scrollLeft)strip.scrollLeft=tab.offsetLeft
    else if(tab.offsetLeft+tab.offsetWidth>strip.scrollLeft+strip.clientWidth)
      strip.scrollLeft=tab.offsetLeft+tab.offsetWidth-strip.clientWidth
    if(current.loaded&&current.restore){
      panel.scrollTop=current.item.top
      current.restore=false
    }
  }
  async function read(tab){
    const {item}=tab
    const page=element('article','reader-page')
    const credit=element('div','reader-credit')
    credit.append(external(item.url,item.publisher,'text'))
    if(Number.isFinite(Date.parse(item.date)))credit.append(new Date(item.date).toLocaleDateString(undefined,{dateStyle:'medium'}))
    const headline=element('h1','',item.title)
    const body=element('div','reader-body')
    const status=element('p','reader-status','Loading article…')
    status.setAttribute('role','status')
    body.append(status)
    const original=external(item.url,'Open original article','btn reader-original')
    original.insertAdjacentHTML('beforeend',icon('ArrowUpRight',16))
    page.append(credit,headline,body,original)
    tab.page=page
    tab.request=new AbortController()
    try{
      const endpoint=local?'/api/reader':'https://oarsrcmxwwdxeawkiidq.supabase.co/functions/v1/reader'
      const response=await fetch(endpoint+'?'+new URLSearchParams({url:item.url}),{
        headers:local?{'X-Tinythumbs':'1'}:{apikey},credentials:'omit',
        signal:AbortSignal.any([tab.request.signal,AbortSignal.timeout(13500)])
      })
      if(!response.ok)throw Error('Article unavailable')
      const data=await response.json()
      const content=data.html&&articleContent(data.html,item.url)
      if(!content)throw Error('No readable article')
      body.replaceChildren(content)
    }catch{
      if(tab.request.signal.aborted)return
      status.textContent='The full article isn’t available in Reader. Open the original to continue.'
      if(item.summary)body.prepend(element('p','',item.summary))
    }
    tab.loaded=true
    if(current===tab)reveal()
  }
  function select(tab){
    if(tab===current){reveal();return}
    remember()
    current=tab
    for(const t of tabs){
      t.button.setAttribute('aria-selected',String(tab===t))
      t.button.tabIndex=t===tab?0:-1
    }
    caption.hidden=compact.hidden=!tab
    if(!tab){
      panel.innerHTML='<div class="viewer-empty">Choose a story from <a class="text" href="#community">Community</a>.</div>'
      return
    }
    caption.href=compact.href=tab.item.url
    panel.setAttribute('aria-labelledby',tab.button.id)
    if(!tab.page)read(tab)
    tab.restore=true
    panel.replaceChildren(tab.page)
    panel.scrollTop=0
    reveal()
  }
  function remove(tab){
    const index=tabs.indexOf(tab)
    if(index===-1)return
    tab.request?.abort()
    tab.button.parentElement.remove()
    tabs.splice(index,1)
    if(!tabs.length)return close()
    if(current===tab)select(tabs[index]||tabs.at(-1))
    current.button.focus({preventScroll:true})
    reveal()
  }
  function add(item){
    const box=element('div','viewer-tab')
    const button=element('button','viewer-title')
    button.id=id+'-tab-'+(++serial)
    button.setAttribute('role','tab')
    button.title=item.title
    button.innerHTML=sprite('Newspaper')
    button.append(element('span','',item.title))
    const exit=element('button','viewer-close')
    exit.innerHTML=icon('Close',13)
    exit.title='Close tab'
    exit.setAttribute('aria-label','Close tab: '+item.title)
    const tab={item,button}
    tabs.push(tab)
    box.append(button,exit)
    strip.append(box)
    button.onclick=()=>select(tab)
    exit.onclick=()=>remove(tab)
    box.onauxclick=e=>{if(e.button===1)remove(tab)}
    button.onkeydown=e=>{
      if(e.key==='Delete'){remove(tab);return}
      const i=tabs.indexOf(tab)
      const next={Home:0,End:tabs.length-1,ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length}[e.key]
      if(!Number.isInteger(next))return
      e.preventDefault()
      select(tabs[next])
      current.button.focus({preventScroll:true})
    }
    return tab
  }
  if(Array.isArray(saved.tabs))for(const row of saved.tabs){
    const item=viewerTab(id,row)
    if(item)add(item)
  }
  select((Number.isInteger(saved.active)&&tabs[saved.active])||tabs[0]||null)
  return {
    visit(row){
      const item=viewerTab(id,row)
      if(item)select(add(item))
    },
    snapshot(){remember();return {tabs:tabs.map(t=>t.item),active:tabs.indexOf(current)}},
    dispose(){tabs.forEach(tab=>tab.request?.abort())},
    reveal,render(){},refresh(){}
  }
}
