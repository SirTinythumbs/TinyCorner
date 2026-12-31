import {safeUrl,deviceKey} from '../lib.js'
import {variantKey} from '../price-history.js?v=4'

function sized(src,width){
  const url=new URL(src)
  if(url.hostname==='cdn.shopify.com'||url.pathname.startsWith('/cdn/shop/'))url.searchParams.set('width',width)
  return url.href
}

export function variantPhoto(offer,v){
  if(offer.accessory)return ''
  return safeUrl(Number.isInteger(v.image)?offer.images?.[v.image]:v.preview)
}

function variantURL(offer,v){
  const url=new URL(v.url||offer.url)
  if(/^\d+$/.test(v.id))url.searchParams.set('variant',v.id)
  return url.href
}

// Save identity only. Prices, stock and drops must come from the current feed.
export function bookmarkKey(id,choice){
  return JSON.stringify([id,choice?.variant||''])
}

export function readBookmarks(entries,oldIds=[],oldVariants={}){
  const rows=Array.isArray(entries)?entries:oldIds.map(id=>({...oldVariants[id],id}))
  const saved=new Map()
  for(const row of rows){
    if(typeof row?.id==='string')saved.set(bookmarkKey(row.id,row),row)
  }
  return saved
}

export function savedTiles(catalog,saved,home=[]){
  const devices=new Map(catalog.map(d=>[d.id,d]))
  const consoles=new Map(home.map(d=>[d.id,d]))
  const tiles=[]
  for(const [key,choice] of saved){
    const device=(choice.home&&consoles.get(choice.id))||devices.get(choice.id)||consoles.get(choice.id)
    if(device)tiles.push({...savedDevice(device,choice),bookmark:choice,bookmarkKey:key})
  }
  return tiles
}

export function savedThumbnail(tile){
  const src=tile.bookmark?.variant&&safeUrl(tile.restore?.image)
  return src?sized(src,640):''
}

export function bookmarkVariant(d,selection){
  if(!selection?.variant)return null
  return {model:deviceKey(d),variant:selection.variant,label:selection.description}
}

export function savedDevice(d,bookmark){
  if(!bookmark?.variant||bookmark.model!==deviceKey(d))return d
  for(const store of d.shopping){
    const v=store.options?.find(v=>variantKey(store,v)===bookmark.variant)
    if(!v)continue
    const state={url:store.url,selected:variantURL(store,v)+'|'+v.name,onlyStock:false}
    const offer=selectedOffer(d,state)
    if(!offer.variant)continue
    return {...d,price:offer.price,stock:offer.stock,savedOffer:offer,
      restore:{state,image:variantPhoto(store,v)}}
  }
  return {...d,price:null,stock:'Check store',savedOffer:{description:bookmark.label,missing:true}}
}

export function selectedOffer(d,state={}){
  const {selected,photo,url,onlyStock}=state
  if(!selected&&!photo)return d
  const offer=url?d.shopping.find(o=>o.url===url):d.shopping.find(o=>o.firstParty&&o.images?.length)
  if(!offer?.options)return d
  const matches=offer.options.filter(v=>
    (!onlyStock||(!offer.stale&&v.stock==='In stock'))&&
    (selected?variantURL(offer,v)+'|'+v.name===selected:variantPhoto(offer,v)===photo))
  if(matches.length!==1)return d
  const v=matches[0]
  return {price:v.price,stock:offer.stale?'Check store':v.stock,
    variant:variantKey(offer,v),store:offer.url,url:variantURL(offer,v),name:offer.name,drop:v.drop,
    description:v.name+' · '+offer.name+(offer.stale?' · Last known price':'')}
}

export function syncPreview(panel){
  panel.updateOffer?.()
  const {selected,photo}=panel.variantState
  let first
  for(const button of panel.querySelectorAll('.variant-preview')){
    const match=selected?button.dataset.key===selected:Boolean(photo)&&button.dataset.photoUrl===photo
    button.setAttribute('aria-pressed',String(match))
    if(match)first??=button
  }
  // Scroll the options only, so the gallery keeps focus and stays visible on mobile.
  if(first&&!selected){
    const list=first.closest('.variant-list')
    const row=first.getBoundingClientRect(),bounds=list.getBoundingClientRect()
    if(row.top<bounds.top||row.bottom>bounds.bottom){
      list.scrollTop+=row.top-bounds.top-(list.clientHeight-row.height)/2
    }
  }
}

export function mountGallery(art,d,label,selected,{icon,esc,panel}){
  const original=d.shopping.find(o=>o.firstParty&&o.images?.length)
  const images=original?.images.map(safeUrl).filter(Boolean)||[]
  const previews=d.shopping.flatMap(o=>(o.options||[]).map(v=>variantPhoto(o,v))).filter(Boolean)
  const state=panel.variantState??={url:'',onlyStock:false}
  function select(key){
    state.historyKey=null
    state.selected=key
    state.photo=null
    syncPreview(panel)
  }
  if(!images.length&&!previews.length){
    panel.previewVariant=(src,name,key)=>{
      select(key)
      art.scrollIntoView({block:'nearest'})
    }
    return
  }
  const gallery=document.createElement('section')
  gallery.className='product-gallery'
  gallery.setAttribute('aria-label',label+' product photos')
  const arrow=(step,name)=>`<button type="button" class="square" data-move="${step}" aria-label="${name} photo">${icon('ArrowRight',16)}</button>`
  gallery.innerHTML=`<div class="gallery-stage">
    <a class="gallery-main" target="_blank" rel="noopener noreferrer" title="Open full-size photo">
      <img alt="" referrerpolicy="no-referrer"><span>${icon('Expand',16)}</span>
    </a>
    <span class="gallery-count" aria-live="polite"></span>
  </div>
  <div class="gallery-nav" ${images.length<2?'hidden':''}>
    ${arrow(-1,'Previous')}
    <div class="gallery-strip">${images.map((src,i)=>`<button type="button" data-photo="${i}" aria-label="Show photo ${i+1}">
      <img loading="lazy" alt="" referrerpolicy="no-referrer" src="${esc(sized(src,128))}"></button>`).join('')}</div>
    ${arrow(1,'Next')}
  </div>`
  const main=gallery.querySelector('.gallery-main'),img=main.querySelector('img')
  const strip=gallery.querySelector('.gallery-strip')
  const count=gallery.querySelector('.gallery-count')
  const stage=gallery.querySelector('.gallery-stage')
  art.replaceWith(gallery)
  stage.prepend(art)
  const badge=art.querySelector('.badge')
  if(badge)stage.append(badge)
  for(const thumb of strip.children){
    thumb.firstElementChild.onerror=()=>{thumb.textContent=Number(thumb.dataset.photo)+1}
  }
  let index=0
  const nav=gallery.querySelector('.gallery-nav')
  function show(i,src=images[i],name=''){
    index=i
    nav.hidden=!images.length||(images.length===1&&i===0)
    const caption=i<0?'Store photo':(i+1)+' / '+images.length
    main.dataset.src=main.href=src
    main.hidden=count.hidden=false
    art.hidden=true
    img.alt=label+' · '+(name||(i<0?caption:'photo '+(i+1)+' of '+images.length))
    img.src=sized(src,1100)
    count.textContent=caption
    for(const b of strip.children)b.setAttribute('aria-pressed',String(Number(b.dataset.photo)===index))
    const active=strip.children[index]
    if(active)strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
  }
  function navigate(step,photo){
    if(!images.length)return
    const start=index<0&&step<0?0:index
    show(photo??(start+step+images.length)%images.length)
    state.selected=null
    state.historyKey=null
    state.photo=images[index]
    syncPreview(panel)
  }
  img.onerror=()=>{
    main.hidden=true
    art.hidden=false
    count.textContent='Photo unavailable'
  }
  gallery.onclick=e=>{
    const b=e.target.closest('button')
    if(b?.dataset.move)navigate(Number(b.dataset.move))
    else if(b?.hasAttribute('data-photo'))navigate(0,Number(b.dataset.photo))
  }
  gallery.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return
    e.preventDefault()
    navigate(e.key==='ArrowRight'?1:-1)
    if(strip.contains(e.target))strip.children[index].focus({preventScroll:true})
  }
  panel.previewVariant=(src,name,key)=>{
    select(key)
    if(src)show(images.indexOf(src),src,name)
    else{
      main.hidden=true
      delete main.dataset.src
      art.hidden=count.hidden=false
      count.textContent='No variant photo'
      index=-1
      for(const b of strip.children)b.setAttribute('aria-pressed','false')
    }
    const bounds=stage.getBoundingClientRect()
    if(bounds.top<gallery.closest('dialog').getBoundingClientRect().top+40||bounds.bottom>window.innerHeight){
      gallery.scrollIntoView({block:'start'})
    }
  }
  if(selected&&(images.includes(selected)||previews.includes(selected)))show(images.indexOf(selected),selected)
  else{
    state.photo=null
    if(selected)state.selected=null
    if(images.length)show(0)
    else main.hidden=count.hidden=true
  }
}

export function variantListings(d){
  const result=d.shopping.filter(o=>o.options?.length)
  for(const store of d.shopping){
    if(!store.firstParty||store.url!==d.url)continue
    for(const item of store.accessories||[]){
      if(item.options?.length)result.push({...item,stale:store.stale,accessory:true})
    }
  }
  return result
}

export function renderVariants(panel,d,{esc,price,link,option,stamp,icon,dropLabel}){
  const listings=variantListings(d)
  const state=panel.variantState??={url:'',onlyStock:false}
  if(!listings.some(o=>o.url===state.url))state.url=(listings.find(o=>o.firstParty)||listings[0]).url
  const choices=accessory=>listings.filter(o=>Boolean(o.accessory)===accessory).map(o=>option(o.url,o.name,state.url)).join('')
  const group=(label,items)=>items?`<optgroup label="${label}">${items}</optgroup>`:''
  panel.innerHTML=`<h4>Color &amp; configuration</h4><div class="variant-tools">
    <select aria-label="Variant listing">${group(d.accessory?'Accessory retailers':d.home?'Console retailers':'Handheld retailers',choices(false))}${group('Accessories',choices(true))}</select>
    <label><input type="checkbox" ${state.onlyStock?'checked':''}> In stock only</label>
    </div><div class="variant-results"></div>`
  function draw(){
    const offer=listings.find(o=>o.url===state.url)
    const rows=offer.options.filter(v=>!state.onlyStock||(!offer.stale&&v.stock==='In stock'))
    const status=offer.stale?'Last known · Check store':'Checked'
    panel.querySelector('.variant-results').innerHTML=`
      <p class="variant-summary" role="status">${rows.length} of ${offer.options.length} options · ${status} ${stamp(offer.checked)}</p>
      ${rows.length?`<div class="shop-list variant-list">${rows.map(v=>{
        const src=variantPhoto(offer,v)
        const url=variantURL(offer,v)
        const info=`<span><strong>${esc(v.name)}</strong><small>${offer.stale?'Check store':esc(v.stock)}</small>${dropLabel({...v,name:offer.name,stale:offer.stale,variant:true},true)}</span>
          <b>${price(v.price)}</b>`
        const arrow=icon('ArrowUpRight',16)
        if(offer.accessory)return link(url,info+arrow,'variant-row')
        const storeLink=link(url,`<span class="sr-only">View ${esc(v.name)} at ${esc(offer.name)}</span>${arrow}`,'variant-store square')
        const key=url+'|'+v.name
        return `<div class="variant-row">
          <button type="button" class="variant-preview" data-key="${esc(key)}" data-photo-url="${esc(src)}"
            title="Preview this colorway">
            ${src?`<img loading="lazy" referrerpolicy="no-referrer" src="${esc(sized(src,96))}" alt="">`:'<small>No photo</small>'}
            <span class="sr-only">Preview </span>${info}
          </button>
          ${storeLink}
        </div>`
      }).join('')}</div>`:'<p class="hint">No confirmed in-stock options for this listing.</p>'}`
    for(const button of panel.querySelectorAll('.variant-preview')){
      button.onclick=()=>panel.previewVariant(button.dataset.photoUrl,button.querySelector('strong').textContent,button.dataset.key)
    }
    for(const img of panel.querySelectorAll('.variant-row img'))img.onerror=()=>img.remove()
    syncPreview(panel)
  }
  panel.querySelector('select').onchange=e=>{state.url=e.target.value;state.selected=null;draw()}
  panel.querySelector('input').onchange=e=>{state.onlyStock=e.target.checked;draw()}
  draw()
}
