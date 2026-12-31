import {watchGacha} from './gacha-count.js?v=2'

// Irasutoya artwork by Takashi Mifune. The pairs locate the centers of
// foreground capsules in the original 287 x 400 machine illustration.
const machine=new URL('./fortune-gacha.png',import.meta.url).href
const capsules=[[164,235],[160,166],[110,189],[209,92],[98,125]]
const coinURL=new URL('./fortune-500yen.png',import.meta.url).href
function validArticle(title){
  return typeof title==='string'&&title.trim().length>0&&!title.includes('#')
}
export async function randomArticle(request=fetch){
  try{
    const response=await request('https://en.wikipedia.org/w/api.php?action=query&format=json&list=random&rnnamespace=0&rnfilterredir=nonredirects&rnlimit=1&origin=*',
      {credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(5000)})
    if(response.ok){
      const article=(await response.json()).query?.random?.[0]
      if(validArticle(article?.title))return article.title
    }
  }catch{/* A blocked or offline request still gets a working article link. */}
  const titles=['Capsule toy','Game Boy','Fortune cookie','Arcade game','Pinball','Origami','Pixel art']
  return titles[Math.floor(Math.random()*titles.length)]
}
export function fortuneState(value={}){
  const draws=Number.isSafeInteger(value?.draws)&&value.draws>=0?value.draws:0
  const last=Number.isInteger(value?.last)&&value.last>=0&&value.last<20?value.last:-1
  return last>=0&&validArticle(value.article)?{draws,last,article:value.article}:{draws,last}
}
export function nextFortune(previous,total=20,random=Math.random){
  const valid=Number.isInteger(previous)&&previous>=0&&previous<total
  return ((valid?previous+1:0)+Math.floor(random()*(total-Number(valid))))%total
}
export function mountFortune(root,{read,save,icon}){
  root.innerHTML=`<button class="fortune-draw" type="button" aria-label="Draw a free fortune capsule">
    <span class="fortune-art"><img src="${machine}" width="287" height="400" alt=""><canvas width="336" height="384" aria-hidden="true"></canvas></span>
    <span class="btn stars">${icon('Star',16)} Draw a fortune ${icon('Star',16)}</span>
  </button>
  <div class="fortune-count">
    <b>Capsules opened</b><span class="sr-only"> by everyone</span>
    <strong class="fortune-total">…</strong>
  </div>
  <div class="fortune-result" role="status" aria-live="polite"></div>`
  const shared=watchGacha(root,root.querySelector('.fortune-total'))
  const play=root.querySelector('button'),screen=root.querySelector('canvas'),ctx=screen.getContext('2d')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const machineImage=root.querySelector('.fortune-art img'),coin=new Image()
  coin.src=coinURL
  // Keep the 112 x 128 motion coordinates at a higher resolution.
  ctx?.scale(3,3)
  const clamp=n=>Math.min(1,Math.max(0,n))

  function paint(t,capsule) {
    ctx.clearRect(0,0,112,128)
    if(t<650 && coin.naturalWidth) {
      const f=clamp((t-130)/520),enter=clamp((f-.65)/.35)
      const x=94-45*Math.sin(Math.min(1,f/.83)*Math.PI/2)
      const y=55+46*f*f-8*Math.sin(Math.PI*f)
      const size=26-16*enter
      ctx.save()
      ctx.beginPath()
      ctx.rect(0,0,112,94)
      ctx.clip()
      ctx.translate(x,y)
      ctx.rotate(-Math.sin(Math.PI*f)*.55)
      ctx.drawImage(coin,-size/2,-size/2,size,size)
      ctx.restore()
    }
    if(t>=1210 && machineImage.naturalWidth) {
      const fall=clamp((t-1210)/250),bounce=clamp((t-1460)/340)
      const [cx,cy]=capsule
      ctx.save()
      ctx.translate(80-24*fall,105+12*fall*fall-7*Math.sin(Math.PI*bounce))
      ctx.rotate((fall+bounce)*Math.PI)
      ctx.scale(.6+.4*fall,.6+.4*fall)
      ctx.beginPath()
      ctx.arc(0,0,10.5,0,2*Math.PI)
      ctx.clip()
      ctx.drawImage(machineImage,cx-26,cy-26,52,52,-10.5,-10.5,21,21)
      ctx.restore()
    }
  }
  const fortunes=[
    "A detour will give you the best view of the day.",
    "An old photograph will answer a question you forgot you asked.",
    "The next time you miss a train, look up. The sky has plans for you.",
    "A quiet place you pass every day is about to become a favorite.",
    "Someone is keeping a small kindness of yours like a lucky coin.",
    "Your next good idea will arrive with wet shoes.",
    "The last frame on the roll will be the one you keep.",
    "A chance encounter will turn into a standing invitation.",
    "An unexpected patch of sunlight will lead you to something worth saving.",
    "A book you lend will come back with a story of its own.",
    "The next unfamiliar bird you hear will point the way home.",
    "A forgotten hobby is waiting to introduce you to a friend.",
    "A tiny discovery will keep you awake past midnight.",
    "Tonight, someone far away will look up at the same star as you.",
    "A window seat will bring you luck.",
    "An ordinary Tuesday will give you a story worth telling.",
    "Your next lucky number is hidden in a street address.",
    "A message from an old friend will arrive just when you need it.",
    "The best part of your next trip will happen before you get there.",
    "A familiar path will look entirely different in the rain."
  ];

  let state=fortuneState(read('fun.fortune',{})),animation,disposed=false
  const result=root.querySelector('.fortune-result')
  async function update(){
    if(state.last<0)return
    result.replaceChildren()
    const title=document.createElement('strong'),message=document.createElement('p'),heading=document.createElement('strong')
    title.textContent='Your fortune';message.textContent=fortunes[state.last]
    heading.textContent='Wikipedia discovery:'
    const line=document.createElement('p')
    line.textContent='Finding an article…'
    result.append(title,message,heading,line)
    const current=state
    const article=current.article||await randomArticle()
    if(disposed||current!==state)return
    if(!current.article){
      const saved=read('fun.fortune',{})
      if(saved?.draws===current.draws&&saved.last===current.last)save('fun.fortune',{...current,article})
    }
    const discovery=document.createElement('a')
    discovery.textContent=article
    discovery.href='https://en.wikipedia.org/wiki/'+encodeURIComponent(article.replaceAll(' ','_'))
    discovery.target='_blank';discovery.rel='noopener noreferrer';discovery.className='text'
    line.replaceChildren(discovery)
  }
  play.onclick=()=>{
    if(play.disabled||disposed)return
    play.disabled=true;play.setAttribute('aria-busy','true')
    shared.draw()
    const capsule=capsules[Math.floor(Math.random()*capsules.length)],start=performance.now()
    const last=nextFortune(state.last,fortunes.length)
    function finish(){
      if(disposed)return
      state={last,draws:Math.min(Number.MAX_SAFE_INTEGER,state.draws+1)}
      save('fun.fortune',state);if(ctx)paint(1820,capsule);update()
      play.disabled=false;play.removeAttribute('aria-busy')
    }
    function tick(now){
      if(disposed)return
      paint(now-start,capsule)
      if(now-start<1820)animation=requestAnimationFrame(tick)
      else finish()
    }
    if(motion.matches||!ctx)finish()
    else animation=requestAnimationFrame(tick)
  }
  // A disabled canvas context still leaves the fortune button usable.
  if(!ctx)screen.hidden=true
  update()
  return {dispose(){disposed=true;shared.dispose();cancelAnimationFrame(animation);play.onclick=null}}
}
