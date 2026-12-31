import {icon} from './icons.js?v=fun2'
import {scores} from './bam-scores.js?v=1'

export const bamWeb=Object.freeze({
  id:'bamweb',name:'Bust-A-Move Web Edition',tag:'WEB EDITION',author:'Taito',
  description:'Bank shots off the walls and match three bubbles to clear the board. Take on 100 rounds or challenge a friend in VS Play.',
  controls:'Aim with ← → and fire with Space. Enter confirms. Esc returns to the menu.',
  url:'https://sirtinythumbs.github.io/Web_Decomps/games/bust-a-move/',embed:'https://sirtinythumbs.github.io/Web_Decomps/games/bust-a-move/',provider:'Web Decomps',columns:1,rows:1
})

// Only the current Web Edition frame may use this browser's score session.
export function connectBam(frame){
  const origin=new URL(bamWeb.embed).origin
  async function handle(event){
    if(event.origin!==origin||!frame.contentWindow||event.source!==frame.contentWindow||
       event.data?.type!=='tinycade:bam-scores'||event.ports.length!==1)return
    const [port]=event.ports
    try{
      const board=await scores(event.data.run)
      port.postMessage(board)
      if(event.data.run)window.dispatchEvent(new CustomEvent('tinycade:bam-board',{detail:board}))
    }catch(error){
      port.postMessage({error:error.message})
    }finally{port.close()}
  }
  window.addEventListener('message',handle)
  return ()=>window.removeEventListener('message',handle)
}

export function syncBamTheme(frame){
  const origin=new URL(bamWeb.embed).origin
  const theme=new MutationObserver(()=>{
    frame.contentWindow?.postMessage({type:'tinycade:theme',dark:document.documentElement.dataset.theme==='dark'},origin)
  })
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
  return ()=>theme.disconnect()
}

export function createBamLauncher(pane,play){
  pane.classList.add('bam-launcher')
  pane.innerHTML=`
    <div class="bam-body">
      <div class="bam-cover">
        <img class="bam-poster" src="assets/bam-play.png" alt="A round of Bust-A-Move" width="256" height="224">
        <button class="btn primary bam-play" type="button">${icon('Play',18)} Launch game</button>
        <div class="bam-keys"><div>Aim <span><kbd>←</kbd> <kbd>→</kbd></span></div>
          <div>Fire <kbd>Space</kbd></div><div>Confirm <kbd>Enter</kbd></div><div>Menu <kbd>Esc</kbd></div></div>
      </div>
      <div class="bam-detail">
        <div class="bam-intro">
          <img src="assets/game-bamweb.png" width="96" height="84" alt="">
          <div><h1>Bust-A-Move <small>Web Edition</small></h1><p>${bamWeb.description}</p></div>
        </div>
        <div class="bam-caption"><h2>1P Leaderboard</h2>
          <button type="button" class="btn bam-refresh" aria-label="Refresh leaderboard" title="Refresh leaderboard">${icon('RefreshCw',16)}</button></div>
        <div class="bam-board">
          <table aria-label="Top ten single-player scores">
            <thead><tr><th scope="col">#</th><th scope="col">Player</th><th scope="col">Round</th><th scope="col">Score</th></tr></thead>
            <tbody></tbody>
          </table>
          <p class="bam-message" role="status">Loading scores…</p>
        </div>
        <div class="bam-rank" role="status" hidden></div>
      </div>
    </div>`
  const find=s=>pane.querySelector(s)
  const rows=find('tbody'),notice=find('.bam-message'),rank=find('.bam-rank')
  const points=n=>n.toLocaleString('en-US')
  function display({entries,personalBest:me}){
    rows.replaceChildren()
    for(const entry of entries.slice(0,10)){
      const row=rows.insertRow()
      if(entry.rank===me?.rank)row.className='bam-mine'
      for(const value of [entry.rank,entry.name,entry.round,points(entry.score)])row.insertCell().textContent=value
    }
    notice.hidden=!!entries.length
    notice.textContent=entries.length?'':'No scores yet. Be the first to join the board!'
    rank.hidden=!me
    rank.textContent=me?'Your place  #'+me.rank+'  ·  '+me.name+'  ·  '+points(me.score)+' pts':''
    rank.title='Best score saved from this browser'
  }
  let timer,version=0,disposed=false
  const frame=pane.closest('.window')
  const help=document.createElement('p')
  help.className='game-help'
  help.textContent='Shared scores · Ranked by points, then round, then earliest entry.'
  frame.querySelector('.statusbar .location').after(help)
  async function refresh(){
    clearTimeout(timer)
    if(disposed||document.hidden||frame.hidden)return
    const call=++version
    try{
      const board=await scores()
      if(call===version)display(board)
    }catch{
      if(call!==version)return
      notice.hidden=false
      notice.textContent=(rows.children.length?'Showing saved results. ':'')+'Leaderboard unavailable. Retrying shortly.'
    }finally{
      if(call===version)timer=setTimeout(refresh,20000)
    }
  }
  const observer=new MutationObserver(refresh)
  observer.observe(frame,{attributes:true,attributeFilter:['hidden']})
  function onBoard(event){
    version++
    clearTimeout(timer)
    display(event.detail)
    timer=setTimeout(refresh,20000)
  }
  window.addEventListener('tinycade:bam-board',onBoard)
  find('.bam-play').onclick=play
  find('.bam-refresh').onclick=refresh
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('focus',refresh)
  refresh()
  return {refresh,render(){},dispose(){
    disposed=true;version++;clearTimeout(timer);observer.disconnect();window.removeEventListener('tinycade:bam-board',onBoard)
    document.removeEventListener('visibilitychange',refresh)
    window.removeEventListener('focus',refresh)
  }}
}
