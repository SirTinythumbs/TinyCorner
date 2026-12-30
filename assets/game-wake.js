// Only the top-level desktop requests screen access. Game frames stay sandboxed.
export function gameWakeLock(api,report){
  let held,waiting=false,wanted=false
  async function sync(active){
    wanted=active
    if(!wanted){
      const old=held
      held=null
      report('')
      if(old)await old.release().catch(()=>{})
      return
    }
    if(held||waiting)return
    if(!api)return report('Screen wake lock unavailable')
    waiting=true
    try{
      const lock=await api.request('screen')
      if(!wanted){lock.release().catch(()=>{});return}
      if(lock.released)return report('Screen wake lock unavailable')
      held=lock
      report('Keeping screen awake')
      lock.addEventListener('release',()=>{
        if(held!==lock)return
        held=null
        report('Screen wake lock released')
      },{once:true})
    }catch{
      if(wanted)report('Screen wake lock unavailable')
    }finally{waiting=false}
  }
  return sync
}

export function watchGameScreen(player,badge){
  const sync=gameWakeLock(navigator.wakeLock,message=>{badge.title=message})
  let playing=false,disposed=false,away=false
  const update=()=>sync(!disposed&&playing&&!away&&!document.hidden&&!player.hidden&&
    player.classList.contains('active')&&player.isConnected)
  const observer=new MutationObserver(update)
  observer.observe(player,{attributes:true,attributeFilter:['class','hidden']})
  const controller=new AbortController()
  const options={signal:controller.signal}
  document.addEventListener('visibilitychange',update,options)
  window.addEventListener('pagehide',()=>{away=true;update()},options)
  window.addEventListener('pageshow',()=>{away=false;update()},options)
  window.addEventListener('focus',update,options)
  return {
    play(value){playing=value;update()},
    dispose(){disposed=true;controller.abort();observer.disconnect();update()}
  }
}
