import {normalize} from '../lib.js'
import {icon,sprite} from './icons.js?v=w64m'

export function catalogFilter({query,range,filters},searchable,matches){
  const tokens=query.trim().toLowerCase().split(/\s+/).map(normalize)
  const groups=Object.entries(filters).filter(([,values])=>values.length)
  return device=>{
    if(range[0]!==0||range[1]!==600){
      if(!device.price||device.price<range[0]||(range[1]<600&&device.price>range[1]))return false
    }
    const key=normalize(searchable(device))
    return tokens.every(t=>key.includes(t))&&groups.every(([group,values])=>values.some(v=>matches(device,group,v)))
  }
}

const fields=['Brand','Budget','Operating system','Form factor','Screen layout','Availability']
export function searchCriteria(data){
  const filters={}
  for(const group of fields){
    if(group!=='Budget'&&data.get(group))filters[group]=[data.get(group)]
  }
  return {query:data.get('terms').trim(),filters,range:[0,Number(data.get('Budget'))||600]}
}

export function externalSearch({query,filters,range},sources){
  const words=[query,...Object.values(filters).flat(),range[1]<600?'up to $'+range[1]:''].filter(Boolean)
  const terms=words.join(' ')||'retro handhelds'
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

export function createFinder(pane,{groups,option,link,esc,count,publishers,show}){
  pane.innerHTML=`<form class="finder" role="search" aria-label="Find handhelds">
    <div class="heading"><h1>${sprite('Search')} Find handhelds</h1><button type="reset" class="text">Reset all</button></div>
    <input type="search" name="terms" aria-label="Search by handheld, brand or chipset" placeholder="Handheld, brand or chipset…" maxlength="180" autocomplete="off">
    <div class="finder-grid">${fields.map(group=>`<label>${group}<select name="${group}"></select></label>`).join('')}</div>
    <div class="finder-summary">
      <div><output aria-live="polite" aria-atomic="true"></output><div class="finder-meter"><i></i></div></div>
      <button type="submit" class="btn primary">View results ${icon('ArrowRight',16)}</button>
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
    const state=criteria(),[found,total]=count(state)
    form.querySelector('output').textContent=found+' of '+total+' handhelds'
    form.querySelector('.finder-meter i').style.width=(total?100*found/total:0)+'%'
    form.querySelector('[type=submit]').disabled=!found
    const links=externalSearch(state,publishers()).map(([name,url])=>link(url,esc(name)+icon('ArrowUpRight',14),'btn'))
    form.querySelector('.finder-web').innerHTML=links.slice(0,3).join('')
    form.querySelector('details').hidden=links.length===3
    form.querySelector('.finder-sources').innerHTML=links.slice(3).join('')
  }
  function refresh(){
    for(const group of fields){
      const select=field(group),value=select.value
      const values=group==='Budget'?[50,100,150,200,250,300,400,500]:groups[group]
      const markup=option('',group==='Budget'?'Any price':'Any',null)+values.map(v=>option(v,group==='Budget'?'Up to $'+v:v,null)).join('')
      if(select.dataset.options!==markup){
        select.dataset.options=markup
        select.innerHTML=markup
        if(values.some(v=>String(v)===value))select.value=value
      }
    }
    update()
  }
  form.oninput=update
  form.onreset=e=>{
    e.preventDefault()
    for(const name of ['terms',...fields])field(name).value=''
    update()
  }
  form.onsubmit=e=>{
    e.preventDefault()
    e.stopPropagation()
    if(!form.querySelector('[type=submit]').disabled)show(criteria())
  }
  refresh()
  function start(query,filters={},range=[0,600]){
    field('terms').value=query
    for(const group of fields){
      const select=field(group)
      const value=group==='Budget'?(range[0]===0?range[1]:''):
        filters[group]?.length===1?filters[group][0]:''
      select.value=String(value)
      if(select.selectedIndex<0)select.value=''
    }
    update()
    focus()
  }
  return {render:refresh,refresh,focus,start}
}
