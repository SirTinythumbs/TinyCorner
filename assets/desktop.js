import {icon,sprite} from './icons.js?v=split1-star1-restore1'

const windowKey=id=>'window.'+id
const minWidth=400,minHeight=235

// Keep the normal rectangle even when the window temporarily fills the desktop.
export function readWindow(id,read){
  const saved=read(windowKey(id),null)
  if(!saved)return {}
  const {left,top,width,height,tall}=saved
  if(![left,top,width,height].every(Number.isFinite)||left<0||top<0||width<=0||height<=0)return {}
  return {rect:{left,top,width,height},restoreHeight:tall===true?{top,height}:null}
}
export function saveWindow({id,rect,restoreHeight},save){
  save(windowKey(id),{...rect,...restoreHeight,tall:Boolean(restoreHeight)})
}
export function fitWindow({rect,restoreHeight},W,H,gutter=0){
  const width=Math.min(W-gutter,Math.max(minWidth,rect.width))
  const height=restoreHeight?H:Math.min(H,Math.max(minHeight,rect.height))
  return {width,height,left:Math.max(gutter,Math.min(rect.left,W-width)),top:Math.min(rect.top,H-height)}
}

// Taskbar order follows creation, while the stack follows activation.
// Keep browsing preferences separate from the navigation history.
export function desktopState(windows,order,full){
  return {
    tasks:[...windows.keys()],
    stack:order.map(win=>win.id),
    minimized:order.filter(win=>win.minimized).map(win=>win.id),
    maximized:order.filter(win=>win.maximized).map(win=>win.id),
    full
  }
}

export function restoreDesktop(state,apps){
  if(!Array.isArray(state?.tasks)||!Array.isArray(state.stack)||!Array.isArray(state.minimized))return
  const available=new Set(apps.map(([id])=>id))
  const tasks=[...new Set(state.tasks.filter(id=>available.has(id)))]
  const stack=[...new Set(state.stack.filter(id=>tasks.includes(id)))]
  if(stack.length!==tasks.length||(!tasks.length&&state.tasks.length))return
  const minimized=new Set(state.minimized)
  const maximized=new Set(Array.isArray(state.maximized)?state.maximized.filter(id=>tasks.includes(id)):[])
  const active=stack.findLast(id=>!minimized.has(id))
  return {tasks,stack,minimized,maximized,active,full:Boolean(active&&state.full===true)}
}

const viewsKey='tt.windowViews'
const innerScrollers=pane=>pane.querySelectorAll('.checklist, .manual article:not([hidden])')
function scrollPosition({pane,pendingScroll}){
  return pendingScroll??{top:pane.scrollTop,inner:Array.from(innerScrollers(pane),el=>el.scrollTop)}
}

export function windowViews(windows){
  // Only apps that explicitly provide browsing settings contribute controls.
  // Never serialize arbitrary forms, contact messages or editor drafts.
  return Object.fromEntries(Array.from(windows,([id,win])=>[id,{
    controls:win.app.snapshot?.(),scroll:scrollPosition(win)
  }]))
}

export function restoreScroll(win){
  const {pane,pendingScroll:pos}=win
  if(!pos||!pane.clientHeight||win.loading)return
  const top=value=>Number.isFinite(value)&&value>0?value:0
  pane.scrollTop=top(pos.top)
  innerScrollers(pane).forEach((el,i)=>el.scrollTop=top(pos.inner?.[i]))
  win.pendingScroll=null
}

// Each app owns one pane. Only the front window hosts the shared tabs,
// comparison tray and owner controls. Mobile shows just that window.
export function mountDesktop({items,search,onOpen,createApp,read,save}){
  const root=document.querySelector('#workspace')
  const find=selector=>root.querySelector(selector)
  const tray=find('#tray'),fresh=find('#fresh')
  const account=find('#account'),publish=find('.publish-status')
  const mobile=matchMedia('(max-width:760px)')
  const windows=new Map()
  let order=[],current=null,full=false
  const launchers=[...items,['info','Info','Info'],['search','Search','Search']]
  const viewers=[['reader','Newspaper','Reader'],['player','Play','TinyMediaPlayer'],['game','Gamepad2','TinyGamePlayer'],['bamweb','Gamepad2','Bust-A-Move \u00b7 Launch']]
  const apps=[...launchers,...viewers]
  root.style.setProperty('--last-step',launchers.length-2)
  const link=([id,g,label])=>
    `<a href="#${id}" draggable="false" aria-label="${label}">${sprite(g)}<span>${label}</span></a>`
  const links=launchers.map(link).join('')
  const control=(id,g,label)=>`<button type="button" id="${id}" title="${label}" aria-label="${label}">${icon(g)}</button>`
  root.innerHTML=`
    <div class="shortcuts" aria-label="Desktop shortcuts" role="group">${launchers.slice(0,-1).map(link).join('')}</div>
    <div class="parking" hidden>
      <div class="tab-row">
        <nav class="window-tabs" aria-label="Window tabs">${items.map(link).join('')}</nav>
        ${control('mobile-find','Search','Search Tinythumbs')}
      </div>
    </div>
    <div class="taskbar" role="group" aria-label="Taskbar">
      <button id="start" aria-expanded="false" aria-controls="start-menu">${sprite('Play')}Start</button>
      ${control('find','Search','Search Tinythumbs')}
      <div class="divider"></div>
      <div class="tasks"></div>
      <div class="system-tray"><span class="tools"></span><time><span class="clock-time"></span><span class="clock-date"></span></time></div>
      ${control('fullscreen','Expand','Full screen')}
    </div>
    <section id="start-menu" aria-label="Start menu" hidden>
      <strong>Tinythumbs</strong>
      <div class="programs">
        <div class="start-links">${links}</div>
        <div class="matches" aria-live="polite"></div>
        <form id="desktop-search" role="search">
          ${icon('Search')}<input type="search" aria-label="Search Tinythumbs" placeholder="Search Tinythumbs…" autocomplete="off">
          <button aria-label="Submit search">${icon('ArrowRight')}</button>
        </form>
      </div>
    </section>`
  const tabs=find('.window-tabs'),row=find('.tab-row'),parking=find('.parking')
  const start=find('#start'),menu=find('#start-menu'),tasks=find('.tasks')
  const input=find('#desktop-search input'),matches=find('.matches')
  const shortcuts=find('.shortcuts'),clock=find('.system-tray time'),tools=find('.tools')
  const clockTime=find('.clock-time'),clockDate=find('.clock-date')
  // Reserve the actual shortcut columns without changing saved window geometry.
  let gutter=0
  function fitShortcuts(){
    gutter=Math.min(shortcuts.offsetWidth,Math.max(0,root.clientWidth-minWidth))
    root.style.setProperty('--shortcut-width',gutter+'px')
    for(const win of windows.values())fit(win)
  }
  fitShortcuts()
  new ResizeObserver(fitShortcuts).observe(shortcuts)
  const taskbar=find('.taskbar'),fullButton=find('#fullscreen'),mobileFind=find('#mobile-find')
  const savedTab=tabs.querySelector('[href="#saved"]')
  savedTab.classList.add('saved')
  savedTab.insertAdjacentHTML('beforeend','<b>0</b>')
  if(account)publish.append(account)
  parking.append(fresh,tray)
  if(publish)parking.append(publish)
  const colors={Purple:'#7e007b',Teal:'#008080',Indigo:'#483b91',Burgundy:'#6b1839',Pine:'#20624e',Slate:'#38495e'}
  const palette=document.createElement('div')
  palette.className='appearance'
  palette.hidden=true
  palette.setAttribute('role','group')
  palette.setAttribute('aria-label','Desktop appearance')
  root.append(palette)
  let color=read('desktopColor','Purple')
  if(!Object.hasOwn(colors,color))color='Purple'
  root.style.backgroundColor=colors[color]
  root.addEventListener('contextmenu',e=>{
    if(mobile.matches||full||e.target!==root&&!shortcuts.contains(e.target))return
    e.preventDefault()
    hideMenu()
    const dark=document.documentElement.dataset.theme==='dark'
    palette.innerHTML=`<strong>Desktop color</strong>`+Object.entries(colors).map(([name,hex])=>
      `<button data-color="${name}" aria-pressed="${name===color}"><i style="background:${hex}"></i>${name}${name===color?icon('Check',16):''}</button>`).join('')+
      `<button data-action="theme">${icon(dark?'Sun':'Moon')}Use ${dark?'light':'dark'} theme</button>`
    palette.hidden=false
    palette.style.left=Math.max(4,Math.min(e.clientX,innerWidth-palette.offsetWidth-6))+'px'
    palette.style.top=Math.max(4,Math.min(e.clientY,innerHeight-palette.offsetHeight-6))+'px'
    palette.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  })
  palette.onclick=e=>{
    const option=e.target.closest('button')
    if(!option)return
    if(option.dataset.color){
      color=option.dataset.color
      root.style.backgroundColor=colors[color]
      save('desktopColor',color)
    }
    palette.hidden=true
  }
  palette.onkeydown=e=>{
    if(e.key==='Escape'){palette.hidden=true;e.stopPropagation()}
    if(!['ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault()
    const buttons=[...palette.querySelectorAll('button')]
    buttons[(buttons.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()
  }
  function tick(){
    const now=new Date()
    clockTime.textContent=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
    clockDate.textContent=now.toLocaleDateString('en-US',{month:'2-digit',day:'2-digit',year:'2-digit'})
    clock.title=now.toLocaleDateString(undefined,{dateStyle:'full'})
    clock.dateTime=now.toISOString()
    setTimeout(tick,60000-now.getTime()%60000)
  }
  tick()

  function updatePageTitle(){
    if(!root.hidden)document.title='Tinythumbs · '+(current?.name||'Desktop')
  }
  function layout(){
    const single=mobile.matches||full
    const fullscreen=full&&!mobile.matches
    root.classList.toggle('fullscreen',fullscreen)
    taskbar.hidden=single
    shortcuts.inert=single
    // Cascade in opening order, independent of which task has focus.
    let step=0
    for(const win of windows.values()){
      win.frame.style.setProperty('--step',win.id==='search'?0:Math.min(step++,launchers.length-2))
      const front=win===current
      const hidden=win.minimized||(single&&!front)
      if(hidden&&!win.frame.hidden)win.pendingScroll=scrollPosition(win)
      win.frame.classList.toggle('active',front)
      win.frame.classList.toggle('maximized',single||Boolean(win.maximized))
      win.frame.classList.toggle('tabbed',single)
      win.frame.style.zIndex=order.indexOf(win)+1
      win.frame.hidden=hidden
      // Game actions live in the title bar even in the tabbed layout.
      win.bar.hidden=single&&win.id!=='game'
      win.task.setAttribute('aria-pressed',String(front))
      if(front)win.pane.id='main'
      else win.pane.removeAttribute('id')
    }
    // Park shared controls when no app is open, including after the last X.
    if(current){
      current.bar.before(row)
      if(publish)current.pane.before(publish)
      current.footer.querySelector('.location').after(fresh)
      current.frame.append(tray)
    }else{
      parking.append(row,fresh,tray)
      if(publish)parking.append(publish)
    }
    if(mobile.matches&&current)current.footer.append(tools)
    else clock.before(tools)
    row.hidden=!single
    if(!single)windows.forEach(fit)
    windows.forEach(restoreScroll)
    current?.app.reveal?.()
    mobileFind.setAttribute('aria-pressed',String(current?.id==='search'))
    for(const a of tabs.children){
      if(a.hash==='#'+current?.id)a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    const selected=tabs.querySelector('[aria-current]')
    if(single&&selected&&(selected.offsetLeft<tabs.scrollLeft||selected.offsetLeft+selected.offsetWidth>tabs.scrollLeft+tabs.clientWidth))
      tabs.scrollLeft=selected.offsetLeft
    if(fullscreen)current.footer.insertBefore(fullButton,current.footer.querySelector('.about'))
    else taskbar.append(fullButton)
    fullButton.title=fullscreen?'Exit full screen':'Full screen'
    fullButton.setAttribute('aria-label',fullButton.title)
    fullButton.innerHTML=icon(fullscreen?'Shrink':'Expand')
    updatePageTitle()
    // The history entry survives refresh without sharing open apps between tabs.
    history.replaceState({...history.state,ttDesktop:desktopState(windows,order,full)},'')
  }
  function activate(win,historyMode='replace'){
    hideMenu()
    document.body.classList.remove('filter-open')
    current=win
    if(win){
      win.minimized=false
      order=order.filter(other=>other!==win)
      order.push(win)
    }else full=false
    const hash='#'+(win?.id||'desktop')
    if(historyMode&&location.hash!==hash)
      history[historyMode+'State'](null,'',hash)
    layout()
  }
  async function dismiss(win,close){
    if(close&&win.app.beforeClose&&!await win.app.beforeClose())return
    rememberDefault(win)
    if(close){
      win.app.dispose?.()
      win.viewerTab?.remove()
      windows.delete(win.id)
      order=order.filter(other=>other!==win)
      win.frame.remove()
      win.task.remove()
    }else win.minimized=true
    if(win===current&&mobile.matches&&!order.some(other=>!other.minimized))return open('community','replace')
    if(win===current)activate(order.findLast(other=>!other.minimized)??null)
    else layout()
    const focusTarget=mobile.matches?mobileFind:full?fullButton:current?.task||start
    focusTarget.focus({preventScroll:true})
  }
  function setFullscreen(value){
    if(mobile.matches)return
    if(!current)open(order.at(-1)?.id||'handhelds')
    full=value
    hideMenu()
    layout()
    const target=(full&&tabs.querySelector('[aria-current]'))||fullButton
    target.focus({preventScroll:true})
  }
  function setMaximized(win,value){
    win.maximized=value
    const button=win.bar.querySelector('.maximize')
    button.title=value?'Restore':'Maximize'
    button.setAttribute('aria-label',button.title+' '+win.name)
    button.innerHTML=icon(value?'Restore':'Maximize')
  }
  const bounds=frame=>({left:frame.offsetLeft,top:frame.offsetTop,width:frame.offsetWidth,height:frame.offsetHeight})
  // Untouched windows use the CSS cascade until closed or refreshed. Don't
  // overwrite a saved layout with a mobile, hidden or full-screen rectangle.
  function rememberDefault(win){
    if(win.rect||win.maximized||full||mobile.matches||win.frame.hidden||!root.clientWidth||!root.clientHeight)return
    win.rect=bounds(win.frame)
    if(!readWindow(win.id,read).rect)saveWindow(win,save)
  }
  window.addEventListener('pagehide',()=>{
    windows.forEach(rememberDefault)
    // Take one synchronous snapshot per tab, even if refresh follows a keystroke.
    try{sessionStorage.setItem(viewsKey,JSON.stringify(windowViews(windows)))}
    catch{ /* Browsing still works if session storage is blocked. */ }
  })
  function fit(win){
    if(win.maximized||full||mobile.matches||!root.clientWidth||win.frame.hidden)return
    if(!win.rect&&win.fitContent)win.rect=bounds(win.frame)
    if(!win.rect)return
    const {left,top,width,height}=fitWindow(win,root.clientWidth,root.clientHeight,gutter)
    Object.assign(win.frame.style,{
      width:width+'px',height:height+'px',left:left+'px',top:top+'px'
    })
    // Keep the preferred rectangle separate so another game can reuse it.
    if(win.fitContent){
      const size=win.fitContent(width,height,minWidth)
      win.frame.style.width=size.width+'px'
      const fittedHeight=Math.min(root.clientHeight,size.height)
      win.frame.style.height=fittedHeight+'px'
      win.frame.style.left=Math.max(gutter,Math.min(win.rect.left,root.clientWidth-size.width))+'px'
      win.frame.style.top=win.restoreHeight?'0px':Math.min(win.rect.top,root.clientHeight-fittedHeight)+'px'
    }
  }
  function windowControls(win){
    const {bar,frame}=win
    let drag
    const clamp=(n,min,max)=>Math.max(min,Math.min(n,max))
    function bind(handle,edge){
      // The footer link doubles as a resize target. Keep ordinary clicks and
      // keyboard activation, but never navigate at the end of a drag.
      const link=handle.matches('a')
      let moved=false
      if(link)handle.onclick=e=>{
        if(moved&&e.detail>0)e.preventDefault()
      }
      handle.onpointerdown=e=>{
        moved=false
        if(drag||e.button!==0||e.target.closest('button,a')||win.maximized||full||mobile.matches)return
        if(!link)e.preventDefault()
        drag={id:e.pointerId,x:e.clientX,y:e.clientY,...bounds(frame)}
        handle.setPointerCapture(e.pointerId)
      }
      handle.onpointermove=e=>{
        if(drag?.id!==e.pointerId||win.maximized||full||mobile.matches)return
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y
        if(link&&!moved&&Math.max(Math.abs(dx),Math.abs(dy))<5)return
        moved=true
        const W=root.clientWidth,H=root.clientHeight
        let {left,top,width,height}=drag
        if(!edge){
          left=clamp(left+dx,gutter,W-width)
          top=clamp(top+dy,0,H-height)
        }else{
          win.fitContent=null
          const minW=Math.min(minWidth,width),minH=Math.min(minHeight,height)
          if(edge.includes('e'))width=clamp(width+dx,minW,W-left)
          if(edge.includes('s'))height=clamp(height+dy,minH,H-top)
          if(edge.includes('w')){
            const right=left+width
            left=clamp(left+dx,gutter,right-minW)
            width=right-left
          }
          if(edge.includes('n')){
            const bottom=top+height
            top=clamp(top+dy,0,bottom-minH)
            height=bottom-top
          }
          if(height!==drag.height)win.restoreHeight=null
        }
        win.rect={left,top,width,height}
        fit(win)
      }
      handle.onlostpointercapture=e=>{
        if(drag?.id!==e.pointerId)return
        drag=null
        if(moved)saveWindow(win,save)
      }
    }
    bind(bar,'')
    const info=win.footer.querySelector('.about')
    if(info)bind(info,'se')
    for(const edge of ['n','s','e','w','ne','nw','se','sw']){
      const handle=document.createElement('div')
      handle.className='resize-edge '+edge
      handle.style.cursor=edge+'-resize'
      handle.setAttribute('aria-hidden','true')
      frame.append(handle)
      bind(handle,edge)
      if(edge==='n'||edge==='s')handle.ondblclick=()=>{
        if(win.maximized||full||mobile.matches)return
        win.fitContent=null
        const {top,height,...horizontal}=bounds(frame)
        win.rect={...horizontal,...(win.restoreHeight||{top:0,height:root.clientHeight})}
        win.restoreHeight=win.restoreHeight?null:{top,height}
        fit(win)
        saveWindow(win,save)
      }
    }
  }
  function makeWindow([id,g,name],view){
    const frame=document.createElement('section')
    frame.className='window'
    frame.setAttribute('aria-label',name+' window')
    frame.dataset.app=id
    const caption=(action,symbol,label)=>`<button type="button" class="${action}" title="${label}" aria-label="${label} ${name}">${icon(symbol)}</button>`
    frame.innerHTML=`
      <header class="titlebar">
        ${sprite(g)}<strong>${name}</strong>
        <div class="caption-buttons">
          ${caption('minimize','Minimize','Minimize')}
          ${caption('maximize','Maximize','Maximize')}
          ${caption('exit','Close','Close')}
        </div>
      </header>
      <div class="pane" tabindex="-1"></div>
      <footer class="statusbar">
        <span class="location">${icon(g,16)}<span>${name}</span></span>
        ${id==='info'?'':'<a class="about" href="#info" draggable="false">'+icon('Info',16)+' Info</a>'}
      </footer>`
    const task=document.createElement('button')
    task.className='task'
    task.dataset.app=id
    task.title=name
    task.innerHTML=sprite(g)+'<span>'+name+'</span>'
    tasks.append(task)
    root.append(frame)
    const bar=frame.querySelector('.titlebar'),pane=frame.querySelector('.pane')
    const win={id,name,task,bar,frame,pane,footer:frame.querySelector('footer'),...readWindow(id,read)}
    if(viewers.some(([key])=>key===id)){
      tabs.insertAdjacentHTML('beforeend',link([id,g,name]))
      win.viewerTab=tabs.lastElementChild
    }
    windows.set(id,win)
    // Raise before processing an input in an overlapping window. Keep each
    // pane mounted so its text selection, scroll position and filters survive.
    const raise=e=>{
      if(current!==win&&!e.target.closest('.caption-buttons'))activate(win)
    }
    frame.addEventListener('pointerdown',raise,true)
    frame.addEventListener('focusin',raise)
    frame.querySelector('.minimize').onclick=()=>dismiss(win,false)
    frame.querySelector('.exit').onclick=()=>dismiss(win,true)
    function toggleMaximized(){
      if(full||mobile.matches)return
      if(current!==win)activate(win)
      rememberDefault(win)
      setMaximized(win,!win.maximized)
      layout()
    }
    frame.querySelector('.maximize').onclick=toggleMaximized
    bar.ondblclick=e=>{if(!e.target.closest('button,a'))toggleMaximized()}
    task.onclick=()=>win===current?dismiss(win,false):activate(win)
    windowControls(win)
    win.pendingScroll=view?.scroll
    // A viewer can change its label without changing its task or saved window ID.
    function setWindowName(label){
      if(win.name===label)return
      win.name=label
      task.title=label
      task.querySelector('span').textContent=label
      if(win.viewerTab){
        win.viewerTab.querySelector('span').textContent=label
        win.viewerTab.setAttribute('aria-label',label)
      }
      for(const button of bar.querySelectorAll('.caption-buttons button')){
        button.setAttribute('aria-label',button.title+' '+label)
      }
      if(current===win)updatePageTitle()
    }
    function sizeToContent(measure){
      win.fitContent=measure
      if(win.app)fit(win) // Restored apps are measured in their first visible layout.
    }
    win.app=createApp(id,pane,view?.controls??{},setWindowName,sizeToContent)
    if(win.app.ready){
      win.loading=true
      win.app.ready.then(()=>{win.loading=false;restoreScroll(win)})
    }
    return win
  }
  function open(id,historyMode='push'){
    if(id==='about')id='info'
    const item=apps.find(app=>app[0]===id)||items[0]
    const win=windows.get(item[0])||makeWindow(item)
    activate(win,historyMode)
    return win.app
  }
  function route(){
    document.querySelector('dialog[open]')?.close()
    const id=location.hash.slice(1)
    if(id==='desktop'&&!mobile.matches){
      for(const win of windows.values())win.minimized=true
      activate(null,null)
    }else open(id,null)
  }
  function startDesktop(){
    const saved=restoreDesktop(history.state?.ttDesktop,apps)
    if(!saved)return route()
    let views
    try{views=JSON.parse(sessionStorage.getItem(viewsKey))}
    catch{ /* Missing or invalid preferences use each app's defaults. */ }
    for(const id of saved.tasks){
      const win=makeWindow(apps.find(app=>app[0]===id),views?.[id])
      win.minimized=saved.minimized.has(id)
      if(saved.maximized.has(id))setMaximized(win,true)
    }
    order=saved.stack.map(id=>windows.get(id))
    full=saved.full
    if(mobile.matches&&!saved.active)return open(order.at(-1)?.id||'handhelds','replace')
    activate(windows.get(saved.active)??null,null)
  }
  window.addEventListener('hashchange',route)
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]')
    if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    document.querySelector('dialog[open]')?.close()
    open(a.hash.slice(1))
  })
  fullButton.onclick=()=>setFullscreen(!full)
  window.addEventListener('resize',()=>{
    palette.hidden=true
    fitShortcuts()
  })
  mobile.onchange=()=>{
    hideMenu()
    if(mobile.matches&&!current)open(order.at(-1)?.id||'handhelds','replace')
    else layout()
  }
  function hideMenu(){
    menu.hidden=true
    start.setAttribute('aria-expanded','false')
  }
  function showMenu(){
    menu.hidden=false
    start.setAttribute('aria-expanded','true')
    document.body.classList.remove('filter-open')
    input.value=''
    updateMatches()
    input.focus()
  }
  start.onclick=()=>menu.hidden?showMenu():hideMenu()
  mobileFind.onclick=find('#find').onclick=()=>open('search').focus()
  const outside=e=>{
    if(!palette.contains(e.target))palette.hidden=true
    if(!menu.hidden&&!menu.contains(e.target)&&!e.target.closest('#start,#find,#mobile-find'))hideMenu()
  }
  document.addEventListener('pointerdown',outside)
  document.addEventListener('focusin',outside)
  document.addEventListener('keydown',e=>{
    if(root.hidden||document.querySelector('dialog[open]'))return
    if(e.key==='Escape'){
      if(!menu.hidden){hideMenu();(mobile.matches?mobileFind:start).focus()}
      else if(full&&!document.body.classList.contains('filter-open'))setFullscreen(false)
      return
    }
    const slash=e.key==='/'&&!e.target.closest('input,textarea,select')
    if(slash||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
      e.preventDefault()
      const field=current?.pane.querySelector('.catalog-search')
      if(slash&&field)field.focus()
      else open('search').focus()
    }
  })
  function updateMatches(){
    const q=input.value.trim()
    const choices=[...menu.querySelectorAll('.start-links a')]
    choices.forEach(a=>a.hidden=!(a.hash==='#info'?'info about.txt':a.textContent.toLowerCase()).includes(q.toLowerCase()))
    matches.innerHTML=q?search(q):''
    find('.start-links').hidden=choices.every(a=>a.hidden)
    find('.programs').scrollTop=0
  }
  input.oninput=updateMatches
  function submit(){
    const q=input.value.trim()
    if(/^about(\.txt)?$/i.test(q)){open('info');return}
    const exact=launchers.find(([id,,name])=>[id,name.toLowerCase()].includes(q.toLowerCase()))
    if(exact){open(exact[0]);return}
    open('search').start(q)
  }
  find('#desktop-search').onsubmit=e=>{e.preventDefault();submit()}
  matches.onclick=e=>{
    const item=e.target.closest('[data-device]')
    if(item){open('handhelds');onOpen(item.dataset.device)}
    else if(e.target.closest('[data-all]'))submit()
    else if(e.target.closest('a'))hideMenu()
  }
  menu.onkeydown=e=>{
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
    const options=[input,...menu.querySelectorAll('.start-links a:not([hidden]),.matches a,.matches button')]
    const step=e.key==='ArrowDown'?1:-1
    e.preventDefault()
    options[(options.indexOf(e.target)+step+options.length)%options.length].focus()
  }
  return {
    startDesktop,route,open,
    close(id){if(windows.has(id))dismiss(windows.get(id),true)},
    app:id=>windows.get(id)?.app,
    render(){for(const win of windows.values()){win.app.render();restoreScroll(win)}},
    refresh(){
      for(const win of windows.values()){
        win.pendingScroll=scrollPosition(win)
        win.app.refresh()
        restoreScroll(win)
      }
    }
  }
}
