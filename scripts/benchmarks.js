import {benchmarks,benchmarkKey as key,inferChip} from '../benchmarks.js'

const root='https://innoreviews.com'
const browser='https://browser.geekbench.com/api/v1/'
const agent='Tinythumbs/1.0 (https://github.com/SirTinythumbs/TinyCorner)'
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const positive=n=>Number.isSafeInteger(n)&&n>0&&n<1_000_000
const day=86400000

export function productChip(p){
  const spec=String(p.body_html||'').slice(0,30000).replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ')
  const variants=(p.variants||[]).map(v=>v.title).join(' ')
  const titleChip=inferChip(p.title)
  const variantsChip=inferChip(variants)
  if(titleChip&&variantsChip&&key(titleChip)!==key(variantsChip))return
  return titleChip||inferChip([p.title,spec,variants].join(' '))
}

// The public CSV is a directory. Its Inno scores are not benchmark points.
export function directory(csv){
  const paths=new Map()
  for(const line of csv.split(/\r?\n/)){
    const match=line.match(/^\d+,([^,"]+),[^,]+,https:\/\/innoreviews\.com\/soc\/([a-z0-9-]+),/)
    if(!match)continue
    const [,name,slug]=match
    const k=key(name)
    paths.set(k,paths.has(k)?null:{name,slug})
  }
  return paths
}

// Each chart contains multiple neighbouring chips. Read only the exact row.
export function openScores(html,{name,slug},date){
  function read(label){
    const heading=html.split('>'+label+'</h3>')[1]
    if(!heading)return
    const matches=[]
    for(const item of heading.split('</ul>')[0].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)){
      const text=item[1].replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
      if(!text.startsWith(name+' '))continue
      const raw=text.slice(name.length).trim().match(/^(\d{1,3}(?:,\d{3})+|\d+)(?: (?:Top|Bottom) \d+%)?$/)?.[1]
      const n=Number(raw?.replaceAll(',',''))
      if(positive(n))matches.push(n)
    }
    if(matches.length===1)return matches[0]
  }
  const single=read('Geekbench 6 (single)'),multi=read('Geekbench 6 (multi)')
  const wild=read('3DMark Wild Life Extreme')
  if(!(single&&multi)&&!wild)return
  return {slug,date,...(single&&multi?{single,multi}:{}),...(wild?{wild}:{})}
}

const modelKey=s=>s.toLowerCase().replace(/[^a-z0-9+]/g,'')
export function selectRun(response,type,model,chip){
  const runs=[]
  for(const hit of response?.data||[]){
    const doc=hit.document
    if(!doc||hit.is_visible!==true||!Number.isSafeInteger(hit.id)||hit.id<=0||
      ![1,true].includes(doc.valid)||!/^Geekbench 6\./i.test(doc.version)||
      [0,false].includes(doc.complete_benchmark))continue
    const metrics=Array.isArray(doc.metrics)?doc.metrics:[]
    const device=String(doc.model||metrics.find(m=>m.id===5)?.value||hit.description||'').trim()
    const exact=model&&modelKey(device.replace(/^(?:Moorechip|QUALCOMM|AYN(?=AYN ))\s+/i,''))===modelKey(model)
    const processor=doc.processor_name||doc.cpu_name
    if(!exact&&key(String(processor||''))!==key(chip))continue
    if(processor&&inferChip(processor)&&key(inferChip(processor))!==key(chip))continue
    if(!device||device.length>100||!positive(doc.score))continue
    if(type==='cpu'&&positive(doc.multicore_score)){
      runs.push({id:hit.id,device,single:doc.score,multi:doc.multicore_score})
    }else if(type==='gpu'){
      const api=doc.compute_api||doc.options?.compute_api||doc.api
      if(!(/^vulkan\b/i.test(api)||(!api&&metrics.some(m=>/^Vulkan(?: \d[.\d]*)?$/i.test(m.value)))))continue
      runs.push({id:hit.id,device,name:String(doc.device_name||doc.gpu_name||'Vulkan').slice(0,70),score:doc.score})
    }
  }
  const value=r=>r.score||Math.sqrt(r.single*r.multi)
  runs.sort((a,b)=>value(a)-value(b))
  return runs[Math.floor((runs.length-1)/2)]
}

async function fetchText(url,token){
  const headers={'User-Agent':agent}
  if(token){
    if(!url.startsWith(browser))throw Error('Invalid host')
    headers.Authorization='Bearer '+token
  }
  const response=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Object.assign(Error('HTTP '+response.status),{status:response.status})
  const body=await response.text()
  if(body.length>8000000)throw Error('Oversize response')
  return body
}

export async function refreshBenchmarks(devices,previous={},{
  now=Date.now(),load=fetchText,wait=delay,token=process.env.GEEKBENCH_API_KEY
}={}){
  const queue=new Map()
  for(const d of devices){
    for(const run of benchmarks(d.chip)){
      const k=key(run.name)
      if(!k||/^(unknown|tbd|na|pending)$/.test(k)||k.length>65||!/[0-9]/.test(k))continue
      const entry=queue.get(k)||{k,chip:run.name,models:[],last:previous[k]?.checked||0}
      if(!d.chip.includes('/')&&!d.name.includes('/'))entry.models.push(d.brand+' '+d.name)
      queue.set(k,entry)
    }
  }
  const data={...previous}
  let paths
  try{
    paths=directory(await load(root+'/rankings/soc/data.csv'))
    if(!paths.size)throw Error()
  }catch{console.warn('Chip directory unavailable, keeping prior results.')}
  let openBudget=12,apiBudget=token?24:0
  const pending=[...queue.values()].sort((a,b)=>
    Number(Boolean(benchmarks(a.chip)[0].overall))-Number(Boolean(benchmarks(b.chip)[0].overall))||
    (previous[a.k]?.openAttempt||0)-(previous[b.k]?.openAttempt||0)||a.last-b.last)
  for(const {k,chip,models,last} of pending){
    const entry={...previous[k]}
    const [ref]=benchmarks(chip)
    const target=paths?.get(k)
    if(target&&openBudget>0&&(!entry.openChecked||now-entry.openChecked>=7*day)){
      openBudget--
      await wait(800)
      entry.openAttempt=now
      try{
        const page=await load(root+'/soc/'+target.slug)
        const scores=openScores(page,target,new Date(now).toISOString().slice(0,10))
        if(scores){
          entry.open={...entry.open,...scores}
          entry.openChecked=now
        }
      }catch(error){
        if([403,429].includes(error.status))openBudget=0
        console.warn('Chip page unavailable',target.slug)
      }
    }
    if(apiBudget>0&&(!last||now-last>=day)){
      // Rotate through the models sharing a chip on subsequent searches.
      const model=models[(entry.cursor||0)%(models.length+1)]
      const query=model||chip
      for(const type of ['cpu','gpu']){
        if(ref[type]||entry[type]||!apiBudget)continue
        apiBudget--
        await wait(800)
        try{
          const params=new URLSearchParams({query,per_page:'10',sort_field:'created_at',sort_direction:'desc'})
          const body=await load(browser+type+'_v6/search?'+params,token)
          const result=selectRun(JSON.parse(body),type,model||'',chip)
          if(result)entry[type]=result
          entry.checked=now
          entry.cursor=(previous[k]?.cursor||0)+1
        }catch(error){
          if([401,403,429].includes(error.status))apiBudget=0
          console.warn('Geekbench lookup unavailable',type,error.status||'')
        }
      }
    }
    if(Object.keys(entry).length)data[k]=entry
  }
  return data
}
