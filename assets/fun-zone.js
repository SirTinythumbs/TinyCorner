import {bamWeb,connectBam,syncBamTheme} from './bam-launcher.js?v=5'
import {watchGameScreen} from './game-wake.js?v=1'
import {icon} from './icons.js?v=fun3'
import {mountFortune} from './fortune-gacha.js?v=7'
import {mountSnes,addDisplayControls} from './snes.js?v=14-display'
import {snesGames} from './snes-games.js?v=1'

// Keep launch targets curated. Saved sessions contain IDs, never arbitrary frames.
export const games=Object.freeze([
  Object.freeze({id:'ecco',name:'Ecco the Dolphin',tag:'OFFICIAL PLAYER',displayControls:true,author:'Ecco the Dolphin team / SEGA',
    description:'Take a dive into the official browser game. The ocean is calling.',
    url:'https://www.eccothedolphin.com/en/#game',
    // The Machine challenge pauses on death until the official host sends a retry message.
    embed:'https://www.eccothedolphin.com/b8e3d5f2.html?base=&hideLog=1&state=homebay',
    controls:'Click the game and press Enter at the title screen. Swim right to start. Arrow keys move, X / Z / A act, and Enter pauses.',columns:2,rows:1}),
  Object.freeze({id:'fourbythree',name:'4 × 3',tag:'DAILY WORD GAME',author:'Hank Green',
    description:'Find the word that connects four groups of three.',
    url:'https://www.hankgreen.com/fourbythree/',embed:'https://www.hankgreen.com/fourbythree/',
    controls:'Select three words and submit a group. One word belongs to all four groups.',columns:1,rows:1}),
  Object.freeze({id:'smush',name:'SMUSH',tag:'DAILY WORD GAME',author:'John Green',
    description:'Make words with the gold letter before the other letters wear out.',
    url:'https://www.hankgreen.com/smush/',embed:'https://www.hankgreen.com/smush/',
    controls:'Tap letters or type a word. Include the gold letter every time. The dots show how many uses each letter has left.',columns:1,rows:1}),
  Object.freeze({id:'bloons4',name:'Bloons Tower Defense 4',tag:'STRATEGY',author:'Ninja Kiwi',square:true,
    description:'Place monkeys along the track and upgrade their towers to pop every bloon.',
    url:'https://www.addictinggames.com/strategy/bloons-tower-defense-4',
    embed:'https://www.addictinggames.com/embed/html5-games/20543',
    controls:'Choose a track and difficulty, then pick a tower on the right and place it beside the track.',columns:1,rows:1}),
  Object.freeze({id:'cuttherope',name:'Cut the Rope',tag:'PHYSICS PUZZLE',author:'ZeptoLab',
    description:'Swing the candy through the stars and cut the ropes to feed Om Nom.',
    url:'https://www.addictinggames.com/puzzle/cut-the-rope',
    embed:'https://www.gameflare.com/embed/cut-the-rope/',
    controls:'Drag across a rope to cut it. Time each cut to catch the stars and feed Om Nom.',columns:1,rows:1}),
  Object.freeze({id:'timetravel',name:'Cut the Rope: Time Travel',tag:'PHYSICS PUZZLE',author:'ZeptoLab',
    description:'Travel through history with Om Nom and feed two hungry monsters in each level.',
    url:'https://www.addictinggames.com/puzzle/cut-the-rope-time-travel',
    embed:'https://www.gameflare.com/embed/cut-the-rope-time-travel/',provider:'Gameflare',
    controls:'Swipe or drag across the ropes. Get one candy to Om Nom and one to his ancestor.',columns:1,rows:1}),
  bamWeb,
  ...snesGames
])
export const gameById=id=>games.find(game=>game.id===id)
export function tileStyle({columns=1,rows=1}={}){
  const span=n=>Number.isInteger(n)?Math.min(3,Math.max(1,n)):1
  return `--tile-columns:${span(columns)};--tile-rows:${span(rows)}`
}
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const external=(url,text,cl='text')=>`<a class="${cl}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}${icon('ArrowUpRight',16)}</a>`

export function gameIcon(id){
  return 'assets/game-'+id+(id==='bloons4'?'.jpg':'.png')
}

function artwork(id){
  // Admin loads the shared module and its artwork from the public site.
  const src=new URL('../'+gameIcon(id),import.meta.url).href
  return `<span class="fun-art fun-art-${id}"><img src="${src}" alt="" loading="lazy"></span>`
}

export function createFunZone(pane,{read,save,play}){
  pane.innerHTML=`<header class="hero short"><div class="wrap"><div><h1>TinyCade</h1><p>A little corner for play. Pick something and take a break.</p></div></div></header>
    <div class="fun-grid" aria-label="Games and little distractions">
      <section class="fun-tile fun-gacha" style="${tileStyle({rows:2})}" aria-labelledby="fortune-heading">
        <h2 id="fortune-heading">Fortune Gacha</h2>
        <p>A tiny capsule. A little possibility.</p><div class="fortune-machine"></div>
      </section>
      ${games.map(game=>`<button type="button" class="fun-tile fun-game ${game.snes?'fun-snes ':''}fun-card-${game.id}" style="${tileStyle(game)}" data-game="${game.id}" aria-label="Play ${esc(game.name)}">
        ${artwork(game.id)}<span class="fun-game-copy"><span class="fun-label">${game.tag}</span><strong>${esc(game.name)}</strong><span>${game.description}</span><span class="fun-launch">${icon('Play',16)} ${game===bamWeb?'View leaderboard':game.embed||game.snes?'Play game':'Open game'} ${icon('ArrowRight',16)}</span></span></button>`).join('')}
    </div><p class="fun-footnote">Made for a little downtime. Games belong to their creators; some open on the original site.</p>`
  const fortune=mountFortune(pane.querySelector('.fortune-machine'),{read,save,icon})
  const click=e=>{
    const game=gameById(e.target.closest('[data-game]')?.dataset.game)
    if(game)play(game.id)
  }
  pane.addEventListener('click',click)
  return {render(){},refresh(){},dispose(){fortune.dispose();pane.removeEventListener('click',click)}}
}

// Reserve the toolbar below the picture before sizing the player.
export function snesWindowSize(width,height,minWidth,measure,compactBar=false){
  return fitFourThree(width,height,minWidth,measure,w=>!compactBar&&w<=645?72:39)
}

// Remeasure if the footer or controls wrap at a narrower width.
export function bamWindowSize(width,height,minWidth,measure){
  // Web_Decomps reserves a 39px row for the controls at launch.
  return fitFourThree(width,height,minWidth,measure,()=>39)
}

function fitFourThree(width,height,minWidth,measure,toolbar){
  for(;;){
    const chrome=measure(width)
    const pictureWidth=width-chrome.width
    const overhead=chrome.height+toolbar(pictureWidth)
    const units=Math.floor(Math.min(pictureWidth/4,(height-overhead)/3))
    const next=Math.max(minWidth,chrome.width+4*units)
    if(next>=width)return {width,height:overhead+Math.round(pictureWidth*3/4)}
    width=next
  }
}

export function createGamePlayer(pane,saved={},setWindowName,sizeToContent){
  pane.classList.add('game-pane')
  const player=pane.closest('.window')
  const title=player.querySelector('.titlebar strong')
  const actions=document.createElement('div')
  actions.className='game-actions'
  title.after(actions)
  const help=document.createElement('p')
  help.className='game-help'
  help.textContent='Choose a game from TinyCade.'
  const badge=player.querySelector('.statusbar .location')
  // Pixelarticons human-arms-up. See pixelarticons-license.txt.
  badge.innerHTML=`<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M10 2h4v4h-4zM7 7h10v2H7zm2 2h2v7H9zm4 0h2v7h-2zm-4 7h2v6H9zm4 0h2v6h-2zm-2-2h2v2h-2zM5 5h2v2H5zM3 3h2v2H3zm14 2h2v2h-2zm2-2h2v2h-2z"/>
  </svg><span>SuperTinyBoy</span>`
  badge.after(help)
  let current,frame,timer,snes,disconnectBam
  const wake=watchGameScreen(player,badge)
  const stop=()=>{disconnectBam?.();disconnectBam=null;wake.play(false);clearTimeout(timer);if(frame)frame.onload=null;frame?.remove();frame=null;snes?.dispose();snes=null}
  async function show(id,launch=false,reload=false){
    const game=gameById(id)
    if(!game)return false
    if(!reload&&launch&&game===bamWeb&&current===game&&frame){frame.focus();return true}
    if(snes&&!await snes.confirmClose())return false
    stop();current=game
    setWindowName(game.name)
    title.innerHTML=`<span>${esc(game.name)}</span> <small>by ${esc(game.author)}</small>`
    player.setAttribute('aria-label',title.textContent+' window')
    const label=game===bamWeb?'Leaderboard':game.snes?'EmulatorJS':'Open original'
    const url=game===bamWeb?'#bamweb':game.snes?'https://emulatorjs.org/':game.url
    actions.innerHTML=`${game.embed||game.snes?'<button class="btn game-restart" type="button" title="Reload" aria-label="Reload">'+icon('RefreshCw',16)+'<span>Reload</span></button>':''}
      <a class="btn" href="${esc(url)}" ${game===bamWeb?'':'target="_blank" rel="noopener noreferrer"'} title="${label}" aria-label="${label}"><span>${label}</span>${icon(game===bamWeb?'BarChart':'ArrowUpRight',16)}</a>`
    help.textContent=game.controls||'Play with your mouse on the original site. Use its browser player if prompted.'
    pane.innerHTML='<div class="game-screen"></div>'
    const screen=pane.querySelector('.game-screen')
    function measureFrame(candidate){
      player.style.width=candidate+'px'
      const style=getComputedStyle(screen)
      return {
        width:player.offsetWidth-screen.offsetWidth+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight),
        height:player.offsetHeight-screen.offsetHeight+parseFloat(style.paddingTop)+parseFloat(style.paddingBottom)
      }
    }
    if(game===bamWeb)sizeToContent((w,h,min)=>bamWindowSize(w,h,min,measureFrame))
    else sizeToContent(game.snes||game.displayControls?(width,height,minWidth)=>
      snesWindowSize(width,height,minWidth,measureFrame,game.displayControls):null)
    if(!game.embed&&!game.snes){
      const provider=game.provider||'the original site'
      screen.innerHTML=`<div class="game-welcome">${artwork(game.id)}<h1>${game.subtitle||game.name}</h1><p>${game.description}</p><p>${esc(game.launchNote||`${provider} hosts this classic on its own site. Open it there to play.`)}</p>${external(game.url,esc('Play on '+provider),'btn primary')}</div>`
      return true
    }
    // Refreshing a desktop restores its launcher, without starting a game or audio.
    if(!launch){
      screen.innerHTML=`<div class="game-welcome">${artwork(game.id)}<h1>${esc(game.name)}</h1><p>${game.description}</p><button class="btn primary game-start" type="button">${icon('Play',16)} Play game</button></div>`
      pane.querySelector('.game-start').onclick=()=>show(id,true)
    }else if(game.snes){
      snes=mountSnes(screen,game,wake.play)
    }else{
      const status=document.createElement('p')
      status.className='game-loading';status.setAttribute('role','status');status.textContent='Loading the official player…'
      screen.append(status)
      frame=document.createElement('iframe')
      if(game.embed.startsWith('https://www.addictinggames.com/embed/')){
        frame.width='100%'
        frame.height='100%'
        frame.setAttribute('scrolling','no')
      }
      if(game.square)frame.className='game-square'
      frame.title=game.name+' - '+(game.provider||'official game player')
      frame.allow='fullscreen; gamepad';frame.allowFullscreen=true
      frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-pointer-lock')
      frame.referrerPolicy='strict-origin'
      if(game===bamWeb){
        frame.className='bam-frame'
        const scores=connectBam(frame),theme=syncBamTheme(frame)
        disconnectBam=()=>{scores();theme()}
        frame.src=game.embed+'?'+new URLSearchParams({tinycade:location.origin,theme:document.documentElement.dataset.theme||'light'})
      }else frame.src=game.embed
      // A frame load finishes the loading message. Open original stays available
      // because a cross-origin load event cannot prove that gameplay works.
      frame.onload=()=>{clearTimeout(timer);status.remove();wake.play(true);if(game===bamWeb&&player.classList.contains('active'))frame.focus()}
      frame.onerror=()=>{wake.play(false);clearTimeout(timer);status.textContent=game===bamWeb?'The game could not load. Try Reload.':'The player could not load. Use Open original to play.'}
      timer=setTimeout(()=>{status.textContent=game===bamWeb?'Still loading? Try Reload.':'Player not appearing? Open the original site above.'},15000)
      screen.append(frame)
      if(game.displayControls)addDisplayControls(screen,frame)
    }
    actions.querySelector('.game-restart').onclick=()=>show(id,true,true)
    return true
  }
  if(gameById(saved.game))show(saved.game)
  else pane.innerHTML='<div class="viewer-empty">Choose a game from <a class="text" href="#fun">TinyCade</a>.</div>'
  return {visit:id=>show(id,true),render(){},refresh(){},snapshot:()=>({game:current?.id}),
    beforeClose:()=>snes?.confirmClose()??true,dispose(){stop();wake.dispose()}}
}
