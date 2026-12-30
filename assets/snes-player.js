// Both pickers share the cartridge's occupancy list, never their selection.
function createSlotPickers(emulator,settings,slots){
  // A previously loaded page may still send just the occupied slot numbers.
  const status=slots?.length===4&&!slots.some(slot=>typeof slot==='string')
    ?slots:['1','2','3','4'].map(slot=>slots?.includes(slot)?0:null)
  const format=new Intl.DateTimeFormat(undefined,{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'})
  const slotNames=status.map((_,i)=>String(i+1))
  const saveSlot=()=>{
    const slot=String(emulator.getSettingValue('save-state-slot'))
    return slotNames.includes(slot)?slot:'1'
  }
  // Keep the native settings menu and the cycle-slot shortcut in range too.
  for(const heading of document.querySelectorAll('.ejs_back_button')){
    if(heading.textContent!=='Save State Slot')continue
    for(const row of heading.parentElement.querySelectorAll('.ejs_option_row')){
      if(!slotNames.includes(row.value))row.remove()
    }
  }
  const changeOption=emulator.changeSettingOption.bind(emulator)
  emulator.changeSettingOption=(name,value,...args)=>{
    if(name==='save-state-slot'&&!slotNames.includes(String(value)))value='1'
    return changeOption(name,value,...args)
  }
  let loadSlot=slotNames.includes(settings.loadSlot)?settings.loadSlot:saveSlot()
  function picker(action,binding,current,choose){
    const element=document.createElement('div')
    element.className='quick-slot'
    const trigger=document.createElement('button')
    trigger.type='button'
    const list=document.createElement('div')
    list.id='quick-'+action.toLowerCase()+'-slots'
    list.hidden=true
    list.setAttribute('role','radiogroup')
    list.setAttribute('aria-label','Quick '+action+' slot')
    trigger.setAttribute('aria-controls',list.id)
    trigger.setAttribute('aria-expanded','false')
    const heading=document.createElement('strong')
    heading.textContent='Quick '+action
    const key=document.createElement('kbd')
    heading.append(key)
    list.append(heading)
    element.append(trigger,list)
    const rows=status.map((_,i)=>{
      const label=document.createElement('label')
      const radio=document.createElement('input')
      radio.type='radio'
      radio.name=list.id
      radio.value=String(i+1)
      const state=document.createElement('span')
      label.append(radio,'Slot '+radio.value,state)
      list.append(label)
      return {radio,state}
    })
    function sync(){
      const selected=current()
      const code=emulator.controls[0][binding]?.value
      key.textContent=emulator.keyMap[code]||''
      key.hidden=!key.textContent
      for(const [i,{radio,state}] of rows.entries()){
        radio.checked=radio.value===selected
        const time=status[i]
        state.textContent=time===undefined?'Unavailable':time===null?'Empty':time===0?'Date unknown':format.format(time)
      }
      const text=rows[Number(selected)-1].state.textContent
      trigger.textContent=selected
      trigger.title='Quick '+action+' slot '+selected+' ('+text+')'
      trigger.setAttribute('aria-label',trigger.title)
    }
    function toggle(open){
      list.hidden=!open
      trigger.setAttribute('aria-expanded',String(open))
      if(!open)return
      const left=element.getBoundingClientRect().left
      list.style.left=Math.min(0,window.innerWidth-left-list.offsetWidth-4)+'px'
      list.querySelector(':checked').focus({preventScroll:true})
    }
    trigger.onclick=()=>toggle(list.hidden)
    for(const type of ['mousedown','touchstart'])element.addEventListener(type,event=>event.stopPropagation())
    list.onchange=event=>{
      choose(event.target.value)
      sync()
      emulator.saveSettings()
    }
    list.onclick=event=>{
      if(event.target.tagName==='INPUT'&&event.detail){
        toggle(false)
        emulator.elements.parent.focus({preventScroll:true})
      }
    }
    element.onkeydown=event=>{
      event.stopPropagation()
      if(!list.hidden&&['Escape','Enter',' '].includes(event.key)){
        event.preventDefault()
        toggle(false)
        trigger.focus()
      }
    }
    element.onkeyup=event=>event.stopPropagation()
    element.onfocusout=event=>{
      if(event.relatedTarget&&!element.contains(event.relatedTarget))toggle(false)
    }
    document.addEventListener('pointerdown',event=>{
      if(!list.hidden&&!element.contains(event.target))toggle(false)
    })
    return {element,sync}
  }
  const save=picker('Save',24,saveSlot,value=>emulator.changeSettingOption('save-state-slot',value))
  const load=picker('Load',25,()=>loadSlot,value=>{loadSlot=value})
  const sync=()=>{save.sync();load.sync()}
  return {save,load,saveSlot,get loadSlot(){return loadSlot},sync,
    mark(slot,savedAt){status[slot-1]=savedAt;sync()}}
}

function mapQuickKeys(emulator){
  // EmulatorJS actions 24 and 25 are quick save and quick load. Migrate the
  // former defaults, preserving custom keyboard and physical gamepad bindings.
  for(const [action,oldKey,key,label] of [[24,49,219,'['],[25,50,221,']']]){
    emulator.keyMap[key]=label
    emulator.defaultControllers[0][action]={...emulator.defaultControllers[0][action],value:key}
    const binding=emulator.controls[0][action]
    if(binding?.value===oldKey)binding.value=key
  }
  emulator.checkGamepadInputs()
}

function addPlayerControls(player,emulator,icons,picker){
  const command=(label,action,right=false)=>{
    const button=document.createElement('button')
    button.type='button'
    button.className='ejs_menu_button'
    button.setAttribute('aria-label',label)
    button.innerHTML=icons[label]
    const tip=document.createElement('span')
    tip.className='ejs_menu_text'+(right?' ejs_menu_text_right':'')
    tip.textContent=label
    button.append(tip)
    button.addEventListener('click',event=>{
      action(button)
      if(event.detail)player.focus({preventScroll:true})
    })
    return button
  }
  // Keep EmulatorJS's own actions and accessible labels, swapping just the artwork.
  for(const button of player.querySelectorAll('.ejs_menu_button')){
    const label=button.querySelector('.ejs_menu_text')?.textContent
    if(icons[label])button.querySelector('svg').outerHTML=icons[label]
  }
  emulator.elements.bottomBar.gamepad[0].before(
    command('Quick Save',()=>emulator.gameManager.quickSave()),picker.save.element,
    command('Quick Load',()=>emulator.gameManager.quickLoad()),picker.load.element
  )
  for(const heading of player.querySelectorAll('.ejs_popup_container > h4')){
    if(icons[heading.textContent])heading.insertAdjacentHTML('afterbegin',icons[heading.textContent])
  }
  for(const link of player.querySelectorAll('.ejs_context_menu li a')){
    const info=link.textContent.startsWith('EmulatorJS')
    if(info){
      // Use the built-in info and license viewer, keeping right-click actions intact.
      const button=command('Info',()=>link.click(),true)
      emulator.elements.bottomBar.contextMenu[0].replaceWith(button)
    }
    const image=icons[link.textContent]||(info&&icons.Info)
    if(image)link.insertAdjacentHTML('afterbegin',image)
  }
  const volume=player.querySelector('.ejs_volume_parent')
  if(!volume)return
  const slider=volume.querySelector('input[type=range]')
  if(slider){
    for(const direction of [-1,1]){
      const button=command(direction<0?'Decrease volume':'Increase volume',()=>{
        // Keep EmulatorJS in charge of audio, mute state and the slider's accessible value.
        slider.stepUp(direction*10)
        slider.dispatchEvent(new Event('input',{bubbles:true}))
        slider.dispatchEvent(new Event('change',{bubbles:true}))
      },true)
      button.classList.add('volume-step')
      if(direction<0)slider.before(button)
      else slider.after(button)
    }
  }
  const toggle=command('Scanlines',button=>{
    button.setAttribute('aria-pressed',String(player.classList.toggle('scanlines')))
    emulator.saveSettings()
  },true)
  toggle.setAttribute('aria-pressed',String(player.classList.contains('scanlines')))
  volume.after(toggle)
}

// Route the toolbar, context menu and mapped shortcuts through the same slots.
function enableQuickStates(emulator,origin,picker){
  let pending
  // EmulatorJS announces its original shared slot before storage confirms the
  // operation. Only announce completed saves/loads and the actual cycle target.
  const announce=emulator.displayMessage.bind(emulator)
  emulator.displayMessage=(text,...args)=>{
    if(pending&&/^(SAVED|LOADED) STATE /i.test(text))return
    if(/^SET SAVE STATE SLOT TO /i.test(text)){
      // The native shortcut posts this message before changing the setting.
      return queueMicrotask(()=>announce('Quick save slot '+picker.saveSlot()+'.',...args))
    }
    return announce(text,...args)
  }
  function request(action,number){
    if(pending)return false
    const slot=Number(number)
    try{
      const bytes=action==='save'?emulator.gameManager.getState().buffer:undefined
      parent.postMessage({type:'snes-quick',slot,action,bytes,paused:emulator.paused},origin,bytes?[bytes]:[])
      pending={slot,action}
      return true
    }catch{
      emulator.displayMessage('Could not capture game progress.')
      return false
    }
  }
  emulator.gameManager.quickSave=()=>request('save',picker.saveSlot())
  emulator.gameManager.quickLoad=()=>request('load',picker.loadSlot)
  window.addEventListener('message',event=>{
    if(event.origin!==origin||event.source!==parent||event.data?.type!=='snes-quick-result'||!pending)return
    const {slot,action}=pending
    pending=null
    const {bytes,error,savedAt}=event.data
    if(error)return emulator.displayMessage('Could not '+action+' slot '+slot+'. Check browser storage.')
    picker.mark(slot,savedAt===undefined?(action==='save'||bytes?0:null):savedAt)
    if(action==='save')return emulator.displayMessage('Quick save complete in slot '+slot+'.')
    if(!bytes)return emulator.displayMessage('Quick save slot '+slot+' is empty.')
    try{
      emulator.gameManager.loadState(new Uint8Array(bytes))
      if(emulator.paused&&!document.hidden){
        emulator.play()
        requestAnimationFrame(()=>requestAnimationFrame(()=>emulator.pause()))
      }
      emulator.displayMessage('Loaded quick save '+slot+'.')
    }catch{emulator.displayMessage('Could not load quick save '+slot+'.')}
  })
}

// Remember explicit player assignments by browser port, without storing device IDs.
// A controller can appear after launch, once the visitor presses a button on it.
function rememberGamepads(emulator,settings){
  const {gamepad,gamepadLabels,gamepadSelection}=emulator
  const name=pad=>pad.id+'_'+pad.index
  const refresh=emulator.updateGamepadLabels.bind(emulator)
  let connected=new Set()
  emulator.updateGamepadLabels=()=>{
    for(const pad of gamepad.gamepads){
      if(connected.has(pad.index)||!settings.ports)continue
      const player=settings.ports.indexOf(pad.index)
      if(player<0)continue
      const current=gamepadSelection.indexOf(name(pad))
      if(current!==-1)gamepadSelection[current]=gamepadSelection[player]
      gamepadSelection[player]=name(pad)
    }
    connected=new Set(gamepad.gamepads.map(pad=>pad.index))
    refresh()
  }
  emulator.updateGamepadLabels()
  for(const select of gamepadLabels){
    select.addEventListener('change',()=>{
      settings.ports=gamepadSelection.map(id=>gamepad.gamepads.find(pad=>name(pad)===id)?.index??null)
      emulator.saveSettings()
    })
  }
}

function restorePlayer(emulator,settings,send,picker){
  const player=document.getElementById('game')
  player.classList.toggle('scanlines',settings.scanlines)
  // Keep the pre-mute level and the built-in Reset mappings intact.
  emulator.volume=settings.volume
  if(settings.controls){
    emulator.controls=settings.controls
  }
  mapQuickKeys(emulator)
  picker.sync()
  const snapshot=()=>({
    volume:emulator.volume,muted:emulator.muted,
    scanlines:player.classList.contains('scanlines'),
    controls:emulator.controls,ports:settings.ports,slot:picker.saveSlot(),loadSlot:picker.loadSlot,
    'virtual-gamepad':emulator.getSettingValue('virtual-gamepad'),
    'virtual-gamepad-left-handed-mode':emulator.getSettingValue('virtual-gamepad-left-handed-mode')
  })
  let previous=JSON.stringify(snapshot())
  // EmulatorJS 4.2.3 calls saveSettings before finishing volume and mute
  // changes, and on every slider hover. Send only completed, changed values.
  emulator.saveSettings=()=>queueMicrotask(()=>{
    const current=snapshot()
    const next=JSON.stringify(current)
    if(next===previous)return
    picker.sync()
    previous=next
    send({type:'snes-settings',settings:current})
  })
  rememberGamepads(emulator,settings)
}

function enableProgress(emulator,origin,progress,warning){
  let prompting=false,wasPaused=false
  window.addEventListener('message',event=>{
    if(event.source!==parent||event.origin!==origin)return
    if(event.data==='snes-prompt'&&!prompting){
      prompting=true
      wasPaused=emulator.paused
      emulator.pause()
    }else if(prompting&&event.data==='snes-cancel'){
      prompting=false
      if(!wasPaused&&!document.hidden)emulator.play()
    }else if(prompting&&event.data==='snes-save'){
      try{
        // getState() returns a standalone copy of the core's current memory.
        const bytes=emulator.gameManager.getState().buffer
        parent.postMessage({type:'snes-progress',bytes,paused:wasPaused},origin,[bytes])
      }catch{
        parent.postMessage({type:'snes-progress'},origin)
      }
    }
  })
  if(warning)emulator.displayMessage(warning)
  if(!progress)return
  try{
    emulator.gameManager.loadState(new Uint8Array(progress.bytes))
    // Startup resizes the WebGL canvas after the launcher clears its status
    // line. Give Snes9x a chance to repaint at that size before pausing.
    if(progress.paused)setTimeout(()=>emulator.pause(),150)
    emulator.displayMessage(progress.paused?'Progress restored. Press Play to continue.':'Progress restored.')
  }catch{
    emulator.displayMessage('Could not restore progress. Starting a new game.')
  }
}

// Only the parent site's fixed launcher may supply a cartridge.
window.addEventListener('message',async function boot(event){
  const admin=location.origin==='https://tinythumbs.blog'&&event.origin==='https://admin.tinythumbs.blog'
  if(window.origin!=='null'||window===parent||event.source!==parent||(!admin&&event.origin!==location.origin)||
    event.data?.type!=='cartridge'||!(event.data.rom instanceof ArrayBuffer))return
  window.removeEventListener('message',boot)
  const send=message=>parent.postMessage(message,event.origin)
  document.documentElement.dataset.theme=event.data.theme
  window.addEventListener('message',update=>{
    if(update.source===parent&&update.origin===event.origin&&update.data?.type==='snes-theme')
      document.documentElement.dataset.theme=update.data.theme
  })
  const {settings={volume:.5,scanlines:false}}=event.data
  try{
    // EmulatorJS checks these properties even with persistence disabled.
    // A sandboxed frame has no storage and the native getters can throw.
    for(const key of ['localStorage','indexedDB']){
      try{void window[key]}catch{Object.defineProperty(window,key,{value:null})}
    }
    // The parent owns the screen lock. Let the core detect that this sandbox has no wake-lock support.
    try{Object.defineProperty(navigator,'wakeLock',{value:undefined})}catch{}
    // Never load the emulator in a top-level page or with the site's origin.
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.crossOrigin='anonymous'
      script.integrity='sha384-wsJ15eKT4ggIXYLLBPxXsY6863+iI1ncAZTx9+kqpfUCATLcZoUOt0z+dSgU3A2v'
      script.src='https://cdn.emulatorjs.org/4.2.3/data/emulator.min.js'
      script.onload=resolve
      script.onerror=reject
      document.head.append(script)
    })
    const defaultOptions={}
    for(const key of ['virtual-gamepad','virtual-gamepad-left-handed-mode']){
      if(settings[key])defaultOptions[key]=settings[key]
    }
    const emulator=window.EJS_emulator=new EmulatorJS('#game',{
      dataPath:'https://cdn.emulatorjs.org/4.2.3/data/',
      system:'snes9x',gameName:event.data.name,
      gameUrl:new File([event.data.rom],event.data.filename),
      volume:settings.muted?0:settings.volume,defaultOptions,
      startOnLoad:true,threads:false,disableDatabases:true,disableLocalStorage:true,
      buttonOpts:{saveState:false,loadState:false,saveSavFiles:false,loadSavFiles:false,
        screenshot:false,screenRecord:false,exitEmulation:false},
      backgroundColor:'#10112c',color:'#6759ca',shaders:{},cacheLimit:0
    })
    emulator.on('start',()=>{
      if(settings.slot)emulator.changeSettingOption('save-state-slot',settings.slot)
      const picker=createSlotPickers(emulator,settings,event.data.slots)
      restorePlayer(emulator,settings,send,picker)
      enableQuickStates(emulator,event.origin,picker)
      addPlayerControls(document.getElementById('game'),emulator,event.data.icons,picker)
      enableProgress(emulator,event.origin,event.data.progress,event.data.warning)
      send('snes-playing')
      // The emulator also pauses through its own keyboard and gamepad controls.
      let paused=false
      setInterval(()=>{
        if(Boolean(emulator.paused)===paused)return
        paused=Boolean(emulator.paused)
        send(paused?'snes-paused':'snes-resumed')
      },500)
    })
    let visible=true
    const visibility=()=>{
      if((document.hidden||!visible)&&emulator.started&&!emulator.paused)emulator.pause()
    }
    document.addEventListener('visibilitychange',visibility)
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visibility()}).observe(document.documentElement)
  }catch(error){
    console.error(error)
    send('snes-error')
  }
})
