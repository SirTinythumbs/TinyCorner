import {apikey} from '../live.js?v=3'

const endpoint='https://oarsrcmxwwdxeawkiidq.supabase.co/rest/v1/tinycade_gacha?id=eq.1&select=total'

export async function gachaTotal(drawId,request=fetch){
  // Retry a lost response with the same ID. The database counts it only once.
  const options={credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',headers:{apikey}}
  if(drawId){
    options.method='PATCH'
    options.headers['Content-Type']='application/json'
    options.headers.Prefer='return=representation'
    options.body=JSON.stringify({draw_id:drawId})
    options.keepalive=true
  }
  for(let attempt=0;;attempt++){
    try{
      const response=await request(endpoint,{...options,signal:AbortSignal.timeout(5000)})
      if(!response.ok)throw Error('Counter unavailable')
      const [row]=await response.json()
      if(!Number.isSafeInteger(row?.total)||row.total<0)throw Error('Invalid count')
      return row.total
    }catch(error){
      if(!drawId||attempt)throw error
    }
  }
}

// Five columns per digit, with one bit for each of the seven LED rows.
const digits=[
  [62,65,65,65,62],[0,66,127,64,0],[98,81,73,73,70],[34,65,73,73,54],
  [24,20,18,127,16],[39,69,69,69,57],[62,73,73,73,50],[1,113,9,5,3],
  [54,73,73,73,54],[38,73,73,73,62]
]
function displayTotal(output,value){
  const text=String(value).padStart(6,'0')
  const dots=document.createElement('canvas')
  dots.width=(text.length*7-2)*10
  dots.height=70
  const ctx=dots.getContext('2d')
  output.textContent=value.toLocaleString()
  if(!ctx)return
  dots.setAttribute('aria-hidden','true')
  const first=text.length-String(value).length
  for(let i=0;i<text.length;i++){
    const columns=digits[text[i]]
    for(let x=0;x<5;x++)for(let y=0;y<7;y++){
      const lit=columns[x]&(1<<y)
      ctx.fillStyle=lit?(i<first?'#995b20':'#ffca56'):'#372a1b'
      ctx.beginPath()
      ctx.arc((7*i+x)*10+5,y*10+5,4,0,2*Math.PI)
      ctx.fill()
    }
  }
  const label=document.createElement('span')
  label.className='sr-only'
  label.textContent=output.textContent
  output.replaceChildren(label,dots)
}

export function watchGacha(root,output){
  let visible=false,disposed=false,reading=false,timer,total=-1
  function show(value){
    // A read that started before a draw can arrive after its response.
    if(disposed||value<total)return
    if(value!==total)displayTotal(output,value)
    total=value
    output.removeAttribute('title')
  }
  function unavailable(){
    if(disposed)return
    if(total<0)output.textContent='—'
    output.title='Shared count unavailable. Retrying shortly.'
  }
  async function refresh(){
    clearTimeout(timer)
    if(disposed||!visible||document.hidden||reading)return
    reading=true
    try{show(await gachaTotal())}catch{unavailable()}
    finally{
      reading=false
      if(!disposed&&visible&&!document.hidden)timer=setTimeout(refresh,6000)
    }
  }
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    refresh()
  })
  observer.observe(root)
  document.addEventListener('visibilitychange',refresh)
  return {
    draw(){gachaTotal(crypto.randomUUID()).then(show,unavailable)},
    dispose(){
      disposed=true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange',refresh)
      observer.disconnect()
    }
  }
}
