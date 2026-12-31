import {normalize} from '../lib.js'
import {icon,sprite} from './icons.js?v=w64m'

export function catalogFilter({query,range,filters,ceiling=600},searchable,matches){
  const tokens=query.trim().toLowerCase().split(/\s+/).map(normalize)
  const groups=Object.entries(filters).filter(([,values])=>values.length)
  return device=>{
    if(range[0]!==0||range[1]!==ceiling){
      if(!device.price||device.price<range[0]||(range[1]!==ceiling&&device.price>range[1]))return false
    }
    const key=normalize(searchable(device))
    return tokens.every(t=>key.includes(t))&&groups.every(([group,values])=>values.some(v=>matches(device,group,v)))
  }
}

export function catalogSettings(state,groups,sorts,ceiling,defaultView){
  const filters={}
  for(const [group,options] of Object.entries(groups)){
    const values=state.filters?.[group]
    if(!Array.isArray(values))continue
    const selected=values.filter(value=>options.includes(value))
    if(selected.length)filters[group]=selected
  }
  const [low,high]=Array.isArray(state.range)?state.range:[]
  const validRange=[low,high].every(n=>Number.isFinite(n)&&n%5===0)&&low>=0&&low<high&&high<=ceiling
  return {
    query:typeof state.query==='string'?state.query:'',
    sort:sorts.includes(state.sort)?state.sort:sorts[0],
    view:['grid','list'].includes(state.view)?state.view:defaultView,
    filters,range:validRange?[low,high]:[0,ceiling],expanded:state.expanded===true
  }
}

const fields=['Brand','Budget','Operating system','Form factor','Screen layout','Availability']
const accessoryFields=['Brand','Budget','Accessory type','Compatible with','Connection','Availability']
const allFields=[...new Set([...fields,...accessoryFields])]
const sections={handhelds:'Handhelds',consoles:'Home Consoles',accessories:'Accessories'}
const priceCeiling=scope=>scope==='consoles'?1500:600
export function budgetValue(scope,range){
  return range?.[0]===0&&range[1]<priceCeiling(scope)?String(range[1]):''
}
export function searchCriteria(data){
  const filters={}
  for(const group of allFields){
    if(group!=='Budget'&&data.get(group))filters[group]=[data.get(group)]
  }
  const scope=data.get('scope')||'all',ceiling=priceCeiling(scope)
  return {scope,ceiling,query:data.get('terms').trim(),filters,range:[0,Number(data.get('Budget'))||ceiling]}
}

export function externalSearch({query,filters,range,scope='all',ceiling=600},sources){
  const words=[query,...Object.values(filters).flat(),range[1]!==ceiling?'up to $'+range[1]:''].filter(Boolean)
  const terms=words.join(' ')||(scope==='accessories'?'mobile gaming accessories':scope==='consoles'?'mini PCs and home consoles':scope==='handhelds'?'retro handhelds':'retro gaming devices')
  const web=q=>'https://www.google.com/search?q='+encodeURIComponent(q)
  const results=[['Google',web(terms)],['YouTube','https://www.youtube.com/results?search_query='+encodeURIComponent(terms)],
    ['Reddit','https://www.reddit.com/r/SBCGaming/search/?restrict_sr=1&q='+encodeURIComponent(terms)]]
  for(const source of sources){
    if(!source.active)continue
    try{
      const url=new URL(source.url)
      if(url.protocol!=='https:')continue
      if(['youtube.com','www.youtube.com'].includes(url.hostname)&&/^\/@[\w.-]+\/?$/.test(url.pathname)){
        results.push([source.name,url.origin+url.pathname.replace(/\/$/,'')+'/search?query='+encodeURIComponent(terms)])
      }else results.push([source.name,web('site:'+url.hostname+' '+terms)])
    }catch{ /* Skip sources without a usable homepage. */ }
  }
  return results
}

export function resultCounts(scope,{handhelds,consoles,catalog,home,accessories=[],allAccessories=[]}){
  const unique=rows=>new Set(rows.map(d=>d.id)).size
  if(scope==='handhelds')return [handhelds.length,catalog.length]
  if(scope==='consoles')return [consoles.length,home.length]
  if(scope==='accessories')return [accessories.length,allAccessories.length]
  return [unique([...handhelds,...consoles,...accessories]),unique([...catalog,...home,...allAccessories])]
}

export function createFinder(pane,{groups,home,accessoryFilters,option,link,esc,count,publishers,show},saved={}){
  pane.innerHTML=`<form class="finder" role="search" aria-label="Find devices">
    <div class="heading"><h1>${sprite('Search')} Find devices</h1><button type="reset" class="text">Reset all</button></div>
    <input type="search" name="terms" aria-label="Search by device, brand or chipset" placeholder="Device, brand or chipset…" maxlength="180" autocomplete="off">
    <label class="finder-scope">Search in<select name="scope"><option value="all">All devices</option>${Object.entries(sections).map(([id,label])=>option(id,label)).join('')}</select></label>
    <div class="finder-grid">${allFields.map(group=>`<label>${group}<select name="${group}"></select></label>`).join('')}</div>
    <div class="finder-summary">
      <div><output aria-live="polite" aria-atomic="true"></output><div class="finder-meter"><i></i></div></div>
      <div class="finder-targets">${Object.entries(sections).map(([id,label])=>`<button type="submit" class="btn primary" value="${id}">${label}</button>`).join('')}</div>
    </div>
    <section aria-label="External search">
      <h2>${icon('Globe',18)} Search beyond Tinythumbs</h2>
      <div class="finder-web"></div>
      <details><summary>Search individual sources</summary><div class="finder-sources"></div></details>
    </section>
  </form>`
  const form=pane.querySelector('form'),field=name=>form.elements.namedItem(name)
  const criteria=()=>searchCriteria(new FormData(form))
  const focus=()=>{field('terms').focus();field('terms').select()}
  function update(){
    const state=criteria(),rows=count(state),[found,total]=resultCounts(state.scope,rows)
    form.querySelector('output').textContent=found+' of '+total+(state.scope==='accessories'?' accessories':' devices')
    form.querySelector('.finder-meter i').style.width=(total?100*found/total:0)+'%'
    for(const btn of form.querySelectorAll('[type=submit]')){
      btn.hidden=state.scope!=='all'&&state.scope!==btn.value
      btn.disabled=!rows[btn.value].length
      btn.innerHTML=sections[btn.value]+' ('+rows[btn.value].length+') '+icon('ArrowRight',14)
    }
    const links=externalSearch(state,publishers()).map(([name,url])=>link(url,esc(name)+icon('ArrowUpRight',14),'btn'))
    form.querySelector('.finder-web').innerHTML=links.slice(0,3).join('')
    form.querySelector('details').hidden=links.length===3
    form.querySelector('.finder-sources').innerHTML=links.slice(3).join('')
  }
  function refresh(){
    const scope=field('scope').value
    const devices=home(),gear=accessoryFilters()
    const activeFields=scope==='accessories'?accessoryFields:scope==='all'?allFields:fields
    const homeKey={Brand:'brand',Availability:'stock','Form factor':'form','Screen layout':'layout','Operating system':'os'}
    for(const group of allFields){
      const select=field(group),value=select.value
      select.parentElement.hidden=select.disabled=!activeFields.includes(group)
      if(select.disabled){select.value='';continue}
      const values=group==='Budget'?[50,100,150,200,250,300,400,500,...(scope==='consoles'?[600,750,1000,1250]:[])]:
        [...new Set([...(scope==='handhelds'||scope==='all'?groups[group]||[]:[]),
          ...(homeKey[group]&&(scope==='consoles'||scope==='all')?devices.map(d=>d[homeKey[group]]):[]),
          ...(scope==='accessories'||scope==='all'?gear[group]||[]:[])])]
      const markup=option('',group==='Budget'?'Any price':'Any',null)+values.map(v=>option(v,group==='Budget'?'Up to $'+v:v,null)).join('')
      if(select.dataset.options!==markup){
        select.dataset.options=markup
        select.innerHTML=markup
        if(values.some(v=>String(v)===value))select.value=value
      }
    }
    update()
  }
  form.oninput=e=>e.target===field('scope')?refresh():update()
  const target=()=>form.querySelector('[type=submit]:not([hidden]):enabled')
  field('terms').onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault()
      target()?.click()
    }
  }
  form.onreset=e=>{
    e.preventDefault()
    start('',{},undefined,field('scope').value)
  }
  form.onsubmit=e=>{
    e.preventDefault()
    e.stopPropagation()
    const button=e.submitter||target()
    if(button&&!button.hidden&&!button.disabled)show(criteria(),button.value)
  }
  function start(query,filters={},range,scope='all',autoFocus=true){
    field('scope').value=scope
    refresh()
    field('terms').value=query
    for(const group of allFields){
      const select=field(group)
      const value=group==='Budget'?budgetValue(scope,range):
        filters[group]?.length===1?filters[group][0]:''
      select.value=String(value)
      if(select.selectedIndex<0)select.value=''
    }
    update()
    if(autoFocus)focus()
  }
  const details=form.querySelector('details')
  const scope=Object.hasOwn(sections,saved.scope)?saved.scope:'all'
  start(typeof saved.query==='string'?saved.query:'',saved.filters??{},saved.range,scope,false)
  details.open=saved.expanded===true
  return {render:refresh,refresh,focus,start,
    snapshot:()=>({...criteria(),query:field('terms').value,expanded:details.open})}
}
