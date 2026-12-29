import {icon,sprite} from './icons.js?v=w64m'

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
  const apps=[...items,['info','Info','Info']]
  root.style.setProperty('--last-step',apps.length-1)
  const link=([id,g,label])=>
    `<a href="#${id}" aria-label="${label}">${sprite(g)}<span>${label}</span></a>`
  const links=apps.map(link).join('')
  const control=(id,g,label)=>`<button type="button" id="${id}" title="${label}" aria-label="${label}">${icon(g)}</button>`
  root.innerHTML=`
    <div class="shortcuts" aria-label="Desktop shortcuts" role="group">${links}</div>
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
      <div class="system-tray"><span class="tools"></span><time></time></div>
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
  const shortcuts=find('.shortcuts'),clock=find('time'),tools=find('.tools')
  const fullButton=find('#fullscreen'),mobileFind=find('#mobile-find')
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
    clock.textContent=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
    clock.title=now.toLocaleDateString(undefined,{dateStyle:'full'})
    clock.dateTime=now.toISOString()
    setTimeout(tick,60000-now.getTime()%60000)
  }
  tick()

  function layout(){
    const single=mobile.matches||full
    shortcuts.inert=single
    // Cascade in opening order, independent of which task has focus.
    let step=0
    for(const win of windows.values()){
      win.frame.style.setProperty('--step',step++)
      const front=win===current
      win.frame.classList.toggle('active',front)
      win.frame.classList.toggle('maximized',single&&front)
      win.frame.style.zIndex=order.indexOf(win)+1
      win.frame.hidden=win.minimized||(single&&!front)
      win.bar.hidden=single
      win.task.setAttribute('aria-pressed',String(front))
      if(front)win.pane.id='main'
      else win.pane.removeAttribute('id')
    }
    // Park shared controls when no app is open, including after the last X.
    if(current){
      current.pane.before(row)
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
    for(const a of tabs.children){
      if(a.hash==='#'+current?.id)a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    const selected=tabs.querySelector('[aria-current]')
    if(single&&selected&&(selected.offsetLeft<tabs.scrollLeft||selected.offsetLeft+selected.offsetWidth>tabs.scrollLeft+tabs.clientWidth))
      tabs.scrollLeft=selected.offsetLeft
    fullButton.title=full?'Restore window':'Full screen'
    fullButton.setAttribute('aria-label',fullButton.title)
    fullButton.innerHTML=icon(full?'Shrink':'Expand')
    if(!root.hidden)document.title='Tinythumbs · '+(current?.name||'Desktop')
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
    layout()
    const hash='#'+(win?.id||'desktop')
    if(historyMode&&location.hash!==hash)
      history[historyMode+'State'](null,'',hash)
  }
  function dismiss(win,close){
    if(close){
      windows.delete(win.id)
      order=order.filter(other=>other!==win)
      win.frame.remove()
      win.task.remove()
    }else win.minimized=true
    if(win===current)activate(order.findLast(other=>!other.minimized)??null)
    else layout()
    const focusTarget=current?.task||start
    focusTarget.focus({preventScroll:true})
  }
  function changeSize(value){
    if(mobile.matches)return
    if(!current)open(order.at(-1)?.id||'handhelds')
    full=value
    hideMenu()
    layout()
    const target=(full&&tabs.querySelector('[aria-current]'))||fullButton
    target.focus({preventScroll:true})
  }
  function dragBar({bar,frame}){
    let drag
    bar.onpointerdown=e=>{
      if(e.button!==0||e.target.closest('button')||full||mobile.matches)return
      drag={x:e.clientX-frame.offsetLeft,y:e.clientY-frame.offsetTop}
      bar.setPointerCapture(e.pointerId)
    }
    bar.onpointermove=e=>{
      if(!drag)return
      frame.style.left=Math.max(0,Math.min(root.clientWidth-frame.offsetWidth,e.clientX-drag.x))+'px'
      frame.style.top=Math.max(0,Math.min(root.clientHeight-frame.offsetHeight,e.clientY-drag.y))+'px'
    }
    bar.onlostpointercapture=()=>{drag=null}
  }
  function makeWindow([id,g,name]){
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
        <span class="location">${icon(g,16)}${name}</span>
        ${id==='info'?'':'<a class="about" href="#info">'+icon('Info',16)+' Info</a>'}
      </footer>`
    const task=document.createElement('button')
    task.className='task'
    task.title=name
    task.innerHTML=sprite(g)+'<span>'+name+'</span>'
    tasks.append(task)
    root.append(frame)
    const bar=frame.querySelector('.titlebar'),pane=frame.querySelector('.pane')
    const win={id,name,task,bar,frame,pane,footer:frame.querySelector('footer')}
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
    frame.querySelector('.maximize').onclick=()=>{if(current!==win)activate(win);changeSize(true)}
    bar.ondblclick=e=>{if(!e.target.closest('button'))changeSize(true)}
    task.onclick=()=>win===current?dismiss(win,false):activate(win)
    dragBar(win)
    win.app=createApp(id,pane)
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
  window.addEventListener('hashchange',route)
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]')
    if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    document.querySelector('dialog[open]')?.close()
    open(a.hash.slice(1))
  })
  fullButton.onclick=()=>changeSize(!full)
  window.addEventListener('resize',()=>{
    palette.hidden=true
    for(const {frame} of windows.values()){
      frame.style.removeProperty('left')
      frame.style.removeProperty('top')
    }
  })
  mobile.onchange=()=>{
    hideMenu()
    if(mobile.matches&&!current)open(order.at(-1)?.id||'handhelds','replace')
    else layout()
  }
  function hideMenu(){
    menu.hidden=true
    start.setAttribute('aria-expanded','false')
    mobileFind.setAttribute('aria-expanded','false')
  }
  function showMenu(){
    menu.hidden=false
    start.setAttribute('aria-expanded','true')
    mobileFind.setAttribute('aria-expanded','true')
    document.body.classList.remove('filter-open')
    input.value=''
    updateMatches()
    input.focus()
  }
  start.onclick=mobileFind.onclick=()=>menu.hidden?showMenu():hideMenu()
  mobileFind.setAttribute('aria-controls','start-menu')
  mobileFind.setAttribute('aria-expanded','false')
  find('#find').onclick=()=>{
    if(menu.hidden)showMenu()
    else{input.focus();input.select()}
  }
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
      else if(full&&!document.body.classList.contains('filter-open'))changeSize(false)
      return
    }
    const slash=e.key==='/'&&!e.target.closest('input,textarea,select')
    if(slash||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){
      e.preventDefault()
      const field=current?.pane.querySelector('.catalog-search')
      if(slash&&field)field.focus()
      else showMenu()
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
    const exact=apps.find(([id,,name])=>[id,name.toLowerCase()].includes(q.toLowerCase()))
    if(exact){open(exact[0]);return}
    open('handhelds').search(q)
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
    route,
    app:id=>windows.get(id)?.app,
    render(){for(const {app} of windows.values())app.render()},
    refresh(){for(const {app} of windows.values())app.refresh()}
  }
}
