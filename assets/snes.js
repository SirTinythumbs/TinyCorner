import {askToSave,progressKey,progressSlot,quickSlots,quickState,savedSlots,validProgress} from './snes-progress.js?v=6'
import {playerIcons} from './snes-icons.js?v=3'

const maxSize=8*1024*1024+512
const settingsKey='tt.superTinyBoy.v1'

// Only these fields are allowed in a preferences message. EmulatorJS
// uses four player maps with numeric action IDs, including empty maps on Clear.
function preferences(data){
  const settings={
    volume:Number.isFinite(data?.volume)?Math.max(0,Math.min(1,data.volume)):.5,
    muted:data?.muted===true,
    scanlines:data?.scanlines===true
  }
  const controls=data?.controls
  const players=[0,1,2,3]
  if(players.every(i=>controls?.[i]&&typeof controls[i]==='object'&&!Array.isArray(controls[i]))){
    settings.controls={}
    for(const i of players){
      const bindings=settings.controls[i]={}
      for(let action=0;action<30;action++){
        const binding=controls[i][action]
        if(!binding)continue
        const {value,value2}=binding
        const button={}
        if(Number.isInteger(value)&&value>=0&&value<=65535)button.value=value
        if(typeof value2==='string'&&value2.length<=64)button.value2=value2
        if(button.value!==undefined||button.value2!==undefined)bindings[action]=button
      }
    }
  }
  if(Array.isArray(data?.ports)&&data.ports.length===4&&
    data.ports.every(port=>port===null||(Number.isInteger(port)&&port>=0&&port<16))){
    settings.ports=data.ports
  }
  if(quickSlots.includes(data?.slot))settings.slot=data.slot
  if(quickSlots.includes(data?.loadSlot))settings.loadSlot=data.loadSlot
  for(const key of ['virtual-gamepad','virtual-gamepad-left-handed-mode']){
    const value=data?.[key]
    if(value==='enabled'||value==='disabled')settings[key]=value
  }
  return settings
}

export function playerSettings(storage=()=>localStorage){
  let fallback
  return {
    read(){
      if(fallback)return fallback
      try{return preferences(JSON.parse(storage().getItem(settingsKey)))}
      catch{return preferences()}
    },
    save(data){
      const settings=preferences(data)
      try{
        storage().setItem(settingsKey,JSON.stringify(settings))
        fallback=undefined
      }catch{fallback=settings} // Retain changes in this tab when storage is blocked.
    }
  }
}
const settings=playerSettings()

// The official Ecco player owns its emulator. Keep display controls in our
// window so they work without accessing the cross-origin game document.
export function addDisplayControls(screen,frame){
  screen.classList.add('game-display')
  const bar=document.createElement('div')
  bar.className='game-display-bar'
  function button(label,action){
    const element=document.createElement('button')
    element.type='button'
    element.className='btn'
    element.onclick=action
    bar.append(element)
    setLabel(element,label)
    return element
  }
  function setLabel(element,label){
    element.title=label
    element.setAttribute('aria-label',label)
    element.innerHTML=playerIcons[label]
  }
  button('Restart',()=>{
    frame.src=frame.src
    frame.focus()
  })
  function display(enabled){
    frame.classList.toggle('scanlines',enabled)
    toggle.setAttribute('aria-pressed',String(enabled))
  }
  const toggle=button('Scanlines',()=>{
    const scanlines=!frame.classList.contains('scanlines')
    display(scanlines)
    settings.save({...settings.read(),scanlines})
    frame.focus()
  })
  display(settings.read().scanlines)
  if(document.fullscreenEnabled&&screen.requestFullscreen){
    const fullscreen=button('Enter Fullscreen',async()=>{
      try{
        if(document.fullscreenElement===screen)await document.exitFullscreen()
        else await screen.requestFullscreen()
      }catch{fullscreen.title='Fullscreen unavailable'}
      frame.focus()
    })
    screen.addEventListener('fullscreenchange',()=>{
      setLabel(fullscreen,document.fullscreenElement===screen?'Exit Fullscreen':'Enter Fullscreen')
    })
  }
  screen.append(bar)
}

export function cartridgeBytes(buffer){
  // A copier header, when present, precedes the 32 KiB ROM banks.
  const extra=buffer.byteLength%32768
  if(buffer.byteLength<32768||buffer.byteLength>maxSize||![0,512].includes(extra))
    throw Error('Choose an uncompressed SNES ROM (.sfc or .smc).')
  return extra?buffer.slice(extra):buffer
}

export function mountSnes(screen,{name,rom:filename},onPlayback=()=>{}){
  const controller=new AbortController()
  const {signal}=controller
  let frame,timer,key,playing=false,prompting=false,hasSave=false,pending
  const status=document.createElement('p')
  status.className='game-loading'
  status.setAttribute('role','status')
  status.textContent='Loading '+name+'…'
  screen.append(status)

  function fallback(message){
    if(signal.aborted)return
    screen.innerHTML='<div class="game-welcome"><h1></h1><p role="status"></p><p>Choose your own .sfc or .smc file to play here. It stays in this tab.</p><input type="file" accept=".sfc,.smc" aria-label="Choose SNES ROM"></div>'
    screen.querySelector('h1').textContent=name
    const note=screen.querySelector('[role=status]')
    note.textContent=message
    const picker=screen.querySelector('input')
    picker.onchange=async()=>{
      const file=picker.files[0]
      if(!file)return
      try{
        if(!/\.(sfc|smc)$/i.test(file.name)||file.size>maxSize)throw Error('Choose an uncompressed SNES ROM up to 8 MB.')
        await start(cartridgeBytes(await file.arrayBuffer()))
      }catch(error){note.textContent=error.message}
    }
  }

  function capture(){
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{
        pending=null
        reject(Error('No response from the emulator'))
      },5000)
      pending=data=>{
        clearTimeout(timeout)
        pending=null
        if(validProgress(data))resolve(data)
        else reject(Error('Could not capture progress'))
      }
      frame.contentWindow.postMessage('snes-save','*')
    })
  }

  async function confirmClose(){
    if(!playing)return true
    if(prompting)return false
    prompting=true
    frame.contentWindow.postMessage('snes-prompt','*')
    const leave=await askToSave(name,hasSave,async()=>progressSlot(key,await capture()))
    if(!leave){
      frame.contentWindow.postMessage('snes-cancel','*')
      frame.focus()
    }
    prompting=false
    return leave
  }

  async function start(rom){
    if(signal.aborted)return
    status.textContent='Starting the SNES emulator…'
    let progress,warning,slots=quickSlots.map(()=>undefined)
    try{
      key=await progressKey(rom)
      const saved=await progressSlot(key)
      if(validProgress(saved))progress=saved
      else if(saved!==undefined)warning='Could not read saved progress. Starting a new game.'
      slots=await savedSlots(key)
    }catch{warning='Game storage is unavailable in this browser.'}
    if(signal.aborted)return
    hasSave=!!progress
    frame=document.createElement('iframe')
    frame.title=name+' — Super Nintendo'
    frame.setAttribute('sandbox','allow-scripts')
    frame.allow='fullscreen; gamepad; autoplay'
    frame.referrerPolicy='no-referrer'
    frame.src=new URL('./snes.html?v=cartridges1',import.meta.url).href
    const theme=()=>document.documentElement.dataset.theme==='dark'?'dark':'light'
    const watchTheme=new MutationObserver(()=>{
      frame.contentWindow.postMessage({type:'snes-theme',theme:theme()},'*')
    })
    signal.addEventListener('abort',()=>watchTheme.disconnect(),{once:true})
    // The sandbox has an opaque origin. Only send the cartridge and save to this frame.
    frame.onload=()=>{
      frame.onload=null
      const transfer=progress?[rom,progress.bytes]:[rom]
      frame.contentWindow.postMessage({type:'cartridge',name,filename,rom,settings:settings.read(),progress,warning,
        icons:playerIcons,theme:theme(),slots},'*',transfer)
      watchTheme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
    }
    window.addEventListener('message',event=>{
      if(event.source!==frame.contentWindow||event.origin!=='null')return
      if(event.data?.type==='snes-settings')settings.save(event.data.settings)
      if(event.data?.type==='snes-quick'&&playing&&!prompting){
        quickState(key,event.data).then(({bytes,savedAt})=>{
          if(!signal.aborted)frame.contentWindow.postMessage({type:'snes-quick-result',bytes,savedAt},'*',bytes?[bytes]:[])
        }).catch(()=>{
          if(!signal.aborted)frame.contentWindow.postMessage({type:'snes-quick-result',error:true},'*')
        })
      }
      if(event.data?.type==='snes-progress')pending?.(event.data)
      if(event.data==='snes-paused')onPlayback(false)
      if(event.data==='snes-resumed')onPlayback(true)
      if(event.data==='snes-playing'){
        onPlayback(true)
        playing=true
        screen.classList.add('snes-playing')
        clearTimeout(timer)
        status.remove()
        frame.focus()
      }
      if(event.data==='snes-error'){
        onPlayback(false)
        clearTimeout(timer)
        status.textContent='The emulator could not start. Check your connection and select Reload.'
      }
    },{signal})
    timer=setTimeout(()=>{status.textContent='Still loading? Check your connection and select Reload.'},30000)
    screen.replaceChildren(status,frame)
  }

  async function load(){
    try{
      // The admin desktop also loads this module and cartridge from the public site.
      const response=await fetch(new URL(filename,import.meta.url),{signal,credentials:'omit'})
      if(response.status===404)return fallback('The hosted cartridge is not available yet.')
      if(!response.ok||Number(response.headers.get('content-length'))>maxSize)throw Error()
      await start(cartridgeBytes(await response.arrayBuffer()))
    }catch{fallback('Could not load the hosted cartridge. Select Reload to try again.')}
  }
  load()
  return {confirmClose,dispose(){controller.abort();clearTimeout(timer);frame?.remove()}}
}
