import {icon,sprite} from './icons.js?v=fun2'

// One resume slot per cartridge and compatible emulator build. The parent
// computes the key before the ROM buffer is transferred to the sandbox.
export async function progressKey(rom){
  const digest=await crypto.subtle.digest('SHA-256',rom)
  return 'snes9x-4.2.3:'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}

export function validProgress(save){
  return save?.bytes instanceof ArrayBuffer&&save.bytes.byteLength>0&&
    save.bytes.byteLength<=8*1024*1024&&typeof save.paused==='boolean'
}

const quickPrefix=key=>key+':quick:'
export const quickSlots=['1','2','3','4']

// Keep only timestamps in the toolbar. Zero identifies a pre-timestamp save.
function saveTime(save){
  if(!validProgress(save))return null
  return Number.isFinite(save.savedAt)&&save.savedAt>0&&save.savedAt<=8.64e15?save.savedAt:0
}

export async function savedSlots(key){
  const prefix=quickPrefix(key)
  const saves=await accessProgress('readonly',store=>quickSlots.map(slot=>store.get(prefix+slot)))
  return saves.map(saveTime)
}

// Quick states have their own namespace. Never replace the resume checkpoint
// unless the visitor explicitly chooses Save in the close dialog.
export async function quickState(key,request,store=progressSlot){
  const {action,slot}=request
  if(!key||!Number.isInteger(slot)||!quickSlots.includes(String(slot)))throw Error('Invalid quick slot')
  const address=quickPrefix(key)+slot
  if(action==='save'&&validProgress(request)){
    const savedAt=Date.now()
    await store(address,{bytes:request.bytes,paused:request.paused,savedAt})
    return {savedAt}
  }else if(action==='load'){
    const result=await store(address)
    if(result!==undefined&&!validProgress(result))throw Error('Invalid quick save')
    return {bytes:result?.bytes,savedAt:saveTime(result)}
  }else throw Error('Invalid quick action')
}

// Use binary IndexedDB storage and wait for commit before destroying the frame.
// A failed write leaves the previous save untouched.
export async function progressSlot(key,save){
  if(!key||(save!==undefined&&!validProgress(save)))throw Error('Invalid save')
  if(save)await accessProgress('readwrite',store=>store.put(save,key))
  else return accessProgress('readonly',store=>store.get(key))
}

function accessProgress(mode,operation){
  return new Promise((resolve,reject)=>{
    let blocked=false
    const open=indexedDB.open('tt.superTinyBoy',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('progress')
    open.onerror=()=>reject(open.error)
    open.onblocked=()=>{
      blocked=true
      reject(Error('Game storage is busy'))
    }
    open.onsuccess=()=>{
      const db=open.result
      if(blocked)return db.close()
      try{
        const tx=db.transaction('progress',mode)
        const request=operation(tx.objectStore('progress'))
        tx.onabort=()=>reject(tx.error)
        tx.oncomplete=()=>resolve(Array.isArray(request)?request.map(item=>item.result):request.result)
      }catch(error){reject(error)}
      finally{db.close()}
    }
  })
}

export function askToSave(name,hasSave,save){
  const dialog=document.createElement('dialog')
  dialog.className='snes-save'
  dialog.setAttribute('aria-labelledby','save-question')
  dialog.setAttribute('aria-describedby','save-detail')
  dialog.innerHTML=`<div class="titlebar">${sprite('Gamepad2')}<strong>SuperTinyBoy</strong>
      <button class="square close" aria-label="Cancel and return to game">${icon('Close')}</button></div>
    <div class="pad">
      <div class="save-copy">${icon('CircleHelp',32)}
        <div><strong id="save-question"></strong><p id="save-detail"></p></div>
      </div>
      <div class="row">
        <button class="btn primary" autofocus>Save</button>
        <button class="btn discard">Don't save</button>
        <button class="btn cancel">Cancel</button>
      </div>
    </div>`
  dialog.querySelector('#save-question').textContent='Save your progress in '+name+'?'
  const detail=dialog.querySelector('#save-detail')
  detail.setAttribute('role','status')
  detail.textContent=hasSave?'Saving replaces your previous save in this browser.':'You’ll pick up here next time you play in this browser.'
  const buttons=dialog.querySelectorAll('button')
  const busy=value=>buttons.forEach(button=>button.disabled=value)
  dialog.querySelector('.close').onclick=dialog.querySelector('.cancel').onclick=()=>dialog.close()
  dialog.querySelector('.discard').onclick=()=>dialog.close('leave')
  dialog.oncancel=event=>{if(buttons[0].disabled)event.preventDefault()}
  dialog.querySelector('.primary').onclick=async()=>{
    busy(true)
    detail.textContent='Saving your progress…'
    try{
      await save()
      dialog.close('leave')
    }catch{
      detail.textContent='Couldn’t save in this browser. Check site storage and try again, or cancel to keep playing.'
      busy(false)
      dialog.querySelector('.cancel').focus()
    }
  }
  return new Promise(resolve=>{
    dialog.onclose=()=>{
      dialog.remove()
      resolve(dialog.returnValue==='leave')
    }
    document.body.append(dialog)
    dialog.showModal()
  })
}
