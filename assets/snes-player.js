function addPlayerControls(player,save){
  const volume=player.querySelector('.ejs_volume_parent')
  if(!volume)return
  const slider=volume.querySelector('input[type=range]')
  if(slider){
    for(const direction of [-1,1]){
      const button=document.createElement('button')
      button.type='button'
      button.className='ejs_menu_button volume-step'
      button.setAttribute('aria-label',direction<0?'Decrease volume':'Increase volume')
      button.textContent=direction<0?'−':'+'
      button.addEventListener('click',event=>{
        // Keep EmulatorJS in charge of audio, mute state and the slider's accessible value.
        slider.stepUp(direction*10)
        slider.dispatchEvent(new Event('input',{bubbles:true}))
        slider.dispatchEvent(new Event('change',{bubbles:true}))
        if(event.detail)player.focus({preventScroll:true})
      })
      if(direction<0)slider.before(button)
      else slider.after(button)
    }
  }
  const toggle=document.createElement('button')
  toggle.type='button'
  toggle.className='ejs_menu_button'
  toggle.setAttribute('aria-label','Scanlines')
  toggle.setAttribute('aria-pressed',String(player.classList.contains('scanlines')))
  // Pixelarticons text-align-justify-box, from the supplied pack.
  toggle.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 2h16v2H4zm0 18h16v2H4zM2 4h2v16H2zm18 0h2v16h-2zM6 7h12v2H6zm0 4h12v2H6zm0 4h12v2H6z"/>
  </svg><span class="ejs_menu_text ejs_menu_text_right">Scanlines</span>`
  toggle.addEventListener('click',event=>{
    const active=player.classList.toggle('scanlines')
    toggle.setAttribute('aria-pressed',String(active))
    save()
    if(event.detail)player.focus({preventScroll:true})
  })
  volume.after(toggle)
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

function restorePlayer(emulator,settings,send){
  const player=document.getElementById('game')
  player.classList.toggle('scanlines',settings.scanlines)
  // Keep the pre-mute level and the built-in Reset mappings intact.
  emulator.volume=settings.volume
  if(settings.controls){
    emulator.controls=settings.controls
    emulator.checkGamepadInputs()
  }
  const snapshot=()=>({
    volume:emulator.volume,muted:emulator.muted,
    scanlines:player.classList.contains('scanlines'),
    controls:emulator.controls,ports:settings.ports,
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
    previous=next
    send({type:'snes-settings',settings:current})
  })
  rememberGamepads(emulator,settings)
  addPlayerControls(player,emulator.saveSettings)
}

// Only the parent site's fixed launcher may supply a cartridge.
window.addEventListener('message',async function boot(event){
  const admin=location.origin==='https://tinythumbs.blog'&&event.origin==='https://admin.tinythumbs.blog'
  if(window.origin!=='null'||window===parent||event.source!==parent||(!admin&&event.origin!==location.origin)||
    event.data?.type!=='cartridge'||!(event.data.rom instanceof ArrayBuffer))return
  window.removeEventListener('message',boot)
  const send=message=>parent.postMessage(message,event.origin)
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
      system:'snes9x',gameName:'Bust-A-Move',
      gameUrl:new File([event.data.rom],'bust-a-move.sfc'),
      volume:settings.muted?0:settings.volume,defaultOptions,
      startOnLoad:true,threads:false,disableDatabases:true,disableLocalStorage:true,
      buttonOpts:{saveState:false,loadState:false,saveSavFiles:false,loadSavFiles:false,
        screenshot:false,screenRecord:false,exitEmulation:false},
      backgroundColor:'#10112c',color:'#6759ca',shaders:{},cacheLimit:0
    })
    emulator.on('start',()=>{
      restorePlayer(emulator,settings,send)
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
