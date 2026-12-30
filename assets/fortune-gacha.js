// Adapted from the owner's TinyVerse fortune machine. Artwork is drawn locally.
export function fortuneState(value={}){
  const draws=Number.isSafeInteger(value?.draws)&&value.draws>=0?value.draws:0
  const last=Number.isInteger(value?.last)&&value.last>=0&&value.last<20?value.last:-1
  return {draws,last}
}
export function nextFortune(previous,total=20,random=Math.random){
  const valid=Number.isInteger(previous)&&previous>=0&&previous<total
  return ((valid?previous+1:0)+Math.floor(random()*(total-Number(valid))))%total
}
export function mountFortune(root,{read,save}){
  root.innerHTML='<button class="fortune-draw" type="button" aria-label="Draw a free fortune capsule"><canvas width="112" height="128" aria-hidden="true"></canvas><span class="btn">Draw a fortune</span></button><div class="fortune-result" role="status" aria-live="polite"></div><p class="fortune-count"></p>'
  const play=root.querySelector('button'),screen=root.querySelector('canvas'),ctx=screen.getContext('2d')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const ink="#180f35", plum="#54264f", pink="#f36594", rose="#ab346e", pearl="#fff3db";
  const colors=[
    ["#ff89ae","#ed3977","#9c235e"],["#79ecff","#4398eb","#3d4eb0"],
    ["#ffe584","#ffac38","#c05e37"],["#9affdc","#3fd8ae","#218695"],
    ["#d8b0ff","#a371ed","#6940ad"],["#ffb692","#ff694b","#c33855"]
  ];
  const round=Math.round;
  const clamp=n=>Math.min(1,Math.max(0,n));

  function rect(x,y,w,h,color,corner=0) {
    ctx.fillStyle=color;
    ctx.fillRect(x+corner,y,w-2*corner,h);
    if (corner) ctx.fillRect(x,y+corner,w,h-2*corner);
  }
  function disk(x,y,r,color) {
    for (let dy=-r;dy<=r;dy++) {
      const dx=round(Math.sqrt(r*r-dy*dy));
      rect(x-dx,y+dy,2*dx+1,1,color);
    }
  }
  const glyphs={
    G:[14,16,23,17,14],A:[14,17,31,17,17],C:[15,16,16,16,15],H:[17,17,31,17,17],
    "1":[2,6,2,2,7],"0":[7,5,5,5,7],"¥":[5,5,2,7,2]
  };
  function letters(text,x,y,color,width=5) {
    for (const char of text) {
      glyphs[char].forEach((row,j)=>{
        for(let i=0;i<width;i++) if(row & (1<<(width-i-1))) rect(x+i,y+j,1,1,color);
      });
      x+=width+1;
    }
  }
  function sparkle(x,y,r) {
    rect(x-r,y,2*r+1,1,"#ffcf55");
    rect(x,y-r,1,2*r+1,"#ffcf55");
    rect(x-1,y-1,3,3,pearl,1);
  }

  // Scan lines keep the shell edges, highlights and seam crisp at both sizes.
  function pod(context,x,y,r,color,angle=0) {
    const [lit,base,shadow]=colors[color];
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let j=-r;j<r;j++) for(let i=-r;i<r;i++) {
      const u=(i+.5)/r,v=(j+.5)/r,d=u*u+v*v;
      if(d>1) continue;
      const seam=v*c-u*s;
      let paint=seam<0 ? (u+v<-.45?lit:base) : (u+v>.63?"#ac96d8":"#eee6ff");
      if(d>.69 && u+v>0) paint=seam<0?shadow:"#8069af";
      if(Math.abs(seam)<.08) paint=shadow;
      if((u+.38)**2+(v+.47)**2<.033) paint="#ffffff";
      if(d>(1-1/r)**2) paint=ink;
      context.fillStyle=paint;
      context.fillRect(x+i,y+j,1,1);
    }
  }
  const stock=[
    [28,48,0],[42,44,3],[58,43,4],[74,42,2],[85,50,0],
    [34,33,2],[49,30,1],[63,32,5],[79,29,3],
    [26,55,1],[41,54,5],[55,56,2],[69,53,1],[84,56,4],
    [27,42,4],[49,44,0],[65,44,3],[82,44,2]
  ];
  function paint(t=0,color=0) {
    ctx.clearRect(0,0,112,128);
    rect(10,120,92,4,"#09091d",2);
    for(const x of [23,76]) rect(x,115,13,7,ink,1);
    // Glass hopper, fluted uprights and stacked capsules.
    rect(13,12,86,57,ink,4);
    rect(15,12,82,55,"#8079cc",3);
    rect(18,13,76,49,"#392961");
    rect(19,18,74,40,"#554580");
    rect(20,19,72,24,"#443776");
    const shake=clamp((t-610)/720);
    stock.forEach(([x,y,k],i)=>{
      const bounce=shake>0&&shake<1 ? Math.sin(shake*Math.PI)*Math.abs(Math.sin(11*shake+i))*6 : 0;
      pod(ctx,x,y-round(bounce),8,k,Math.sin(4*i+10*shake)*.8);
    });
    rect(16,16,2,43,"#cfdaff");
    rect(94,16,2,43,"#aea1ee");
    rect(19,18,3,39,"#cdffff73");
    for(let i=0;i<14;i++) {
      rect(22+i*2,42-i*2,5,2,"#ffffff40");
      rect(25+i*2,47-i*2,2,2,"#ffffff36");
    }
    rect(23,20,2,9,pearl);
    sparkle(72,23,3);
    sparkle(38,49,2);
    // Marquee.
    rect(11,4,90,14,ink,3);
    rect(13,5,86,11,rose,2);
    rect(14,5,84,8,pink,2);
    rect(17,5,78,2,"#ffc4ce");
    rect(35,2,42,15,ink,3);
    rect(37,3,38,12,"#ffcb60",2);
    rect(38,4,36,10,"#4d295c",1);
    letters("GACHA",42,6,"#fff0a9");
    sparkle(25,10,3);
    sparkle(87,10,3);
    // Enamel cabinet.
    rect(11,58,90,62,ink,3);
    rect(13,59,86,58,plum,2);
    rect(14,60,84,54,rose,2);
    rect(15,60,80,51,pink,2);
    rect(16,61,78,2,"#ffc6ce");
    rect(16,64,2,41,"#ff98b2");
    rect(94,65,2,40,"#e74a88");
    rect(12,112,88,4,ink);
    rect(14,113,84,2,"#9e70c3");
    // Coin slot and enamel price plate.
    rect(60,67,28,22,plum,2);
    rect(61,67,26,20,"#efc4ec",2);
    rect(62,68,24,18,"#595085",1);
    rect(64,70,20,4,ink,1);
    rect(65,77,18,8,"#fff0ac");
    letters("¥100",66,78,plum,3);
    // Crank with a knurled bar and two little screw heads.
    disk(38,80,14,plum);
    disk(38,78,13,ink);
    disk(38,78,12,"#9781c9");
    disk(37,77,10,"#f8edfb");
    disk(38,78,8,"#b8addc");
    const turn=clamp((t-620)/610);
    const angle=(1-(1-turn)**2)*Math.PI*2;
    for (let i=-10;i<=10;i++) {
      const x=38+round(i*Math.cos(angle)), y=78+round(i*Math.sin(angle));
      rect(x-2,y-2,5,6,ink,1);
    }
    for (let i=-10;i<=10;i++) {
      const x=38+round(i*Math.cos(angle)), y=78+round(i*Math.sin(angle));
      rect(x-1,y-1,3,3,"#7165ac");
      rect(x-1,y-1,2,1,pearl);
    }
    for(const x of [21,89]) for(const y of [66,106]) rect(x,y,2,2,plum);
    // Delivery chute.
    rect(33,94,46,23,ink,2);
    rect(35,95,42,20,"#954274",2);
    rect(37,96,38,17,"#241332",2);
    rect(38,98,36,7,"#100b23");
    if(t>=1210) {
      const fall=clamp((t-1210)/250),bounce=clamp((t-1460)/340);
      const y=89+16*fall*fall-4*Math.sin(Math.PI*bounce);
      ctx.save();
      ctx.beginPath();ctx.rect(37,96,38,20);ctx.clip();
      pod(ctx,56,round(y),10,color,(fall+bounce)*Math.PI);
      ctx.restore();
    }
    rect(34,113,44,2,"#ffb9c9");
    if(t>0 && t<650) {
      const f=t/650, x=round(101-27*Math.min(1,f*1.17)),y=round(34+49*f-14*Math.sin(Math.PI*f));
      ctx.save();
      ctx.beginPath();ctx.rect(0,0,112,72);ctx.clip();
      disk(x,y,10,ink);disk(x,y,9,"#989bbb");disk(x,y-1,8,"#f3f6ff");
      disk(x,y-1,7,"#c2cde5");letters("100",x-5,y-3,"#485578",3);
      rect(x-3,y-6,6,1,pearl);rect(x-3,y+4,6,1,"#8189a6");
      ctx.restore();
    }
    if(t>1310) {
      sparkle(28,100,3);sparkle(83,107,3);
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
  const result=root.querySelector('.fortune-result'),counter=root.querySelector('.fortune-count')
  function update(){
    counter.textContent=state.draws.toLocaleString()+(state.draws===1?' capsule':' capsules')+' opened in this browser'
    if(state.last<0)return
    result.replaceChildren()
    const title=document.createElement('strong'),message=document.createElement('p'),discovery=document.createElement('a')
    title.textContent='Your fortune';message.textContent=fortunes[state.last]
    discovery.textContent='A random Wikipedia discovery ↗';discovery.href='https://en.wikipedia.org/wiki/Special:Random'
    discovery.target='_blank';discovery.rel='noopener noreferrer';discovery.className='text'
    result.append(title,message,discovery)
  }
  play.onclick=()=>{
    if(play.disabled||disposed)return
    play.disabled=true;play.setAttribute('aria-busy','true')
    const color=Math.floor(Math.random()*colors.length),start=performance.now()
    const last=nextFortune(state.last,fortunes.length)
    function finish(){
      if(disposed)return
      state={last,draws:Math.min(Number.MAX_SAFE_INTEGER,state.draws+1)}
      save('fun.fortune',state);if(ctx)paint(1820,color);update()
      play.disabled=false;play.removeAttribute('aria-busy')
    }
    function tick(now){
      if(disposed)return
      paint(now-start,color)
      if(now-start<1820)animation=requestAnimationFrame(tick)
      else finish()
    }
    if(motion.matches||!ctx)finish()
    else animation=requestAnimationFrame(tick)
  }
  // A disabled canvas context still leaves the fortune button usable.
  if(ctx)paint()
  else screen.hidden=true
  update()
  return {dispose(){disposed=true;cancelAnimationFrame(animation);play.onclick=null}}
}
