import {safeUrl} from '../lib.js'

function sized(src,width){
  const url=new URL(src)
  if(url.hostname==='cdn.shopify.com'||url.pathname.startsWith('/cdn/shop/'))url.searchParams.set('width',width)
  return url.href
}

export function mountGallery(art,d,label,selected,{icon,esc}){
  const original=d.shopping.find(o=>o.firstParty&&o.url===d.url&&o.images?.length)
  const images=original?.images.map(safeUrl).filter(Boolean)
  if(!images?.length)return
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
  <div class="gallery-nav" ${images.length===1?'hidden':''}>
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
  function show(i){
    index=(i+images.length)%images.length
    const src=images[index]
    main.dataset.src=main.href=src
    main.hidden=false
    art.hidden=true
    img.alt=label+' · photo '+(index+1)+' of '+images.length
    img.src=sized(src,1100)
    count.textContent=(index+1)+' / '+images.length
    for(const b of strip.children)b.setAttribute('aria-pressed',String(Number(b.dataset.photo)===index))
    const active=strip.children[index]
    strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
  }
  img.onerror=()=>{
    main.hidden=true
    art.hidden=false
    count.textContent='Photo unavailable · '+(index+1)+' / '+images.length
  }
  gallery.onclick=e=>{
    const b=e.target.closest('button')
    if(b)show(b.dataset.move?index+Number(b.dataset.move):Number(b.dataset.photo))
  }
  gallery.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return
    e.preventDefault()
    show(index+(e.key==='ArrowRight'?1:-1))
    if(strip.contains(e.target))strip.children[index].focus({preventScroll:true})
  }
  show(Math.max(0,images.indexOf(selected)))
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

export function renderVariants(panel,d,{esc,price,link,option,stamp,icon}){
  const listings=variantListings(d)
  const state=panel.variantState??={url:'',onlyStock:false}
  if(!listings.some(o=>o.url===state.url))state.url=(listings.find(o=>o.firstParty)||listings[0]).url
  const choices=accessory=>listings.filter(o=>Boolean(o.accessory)===accessory).map(o=>option(o.url,o.name,state.url)).join('')
  const group=(label,items)=>items?`<optgroup label="${label}">${items}</optgroup>`:''
  panel.innerHTML=`<h4>Color &amp; configuration</h4><div class="variant-tools">
    <select aria-label="Variant listing">${group('Handheld retailers',choices(false))}${group('Accessories',choices(true))}</select>
    <label><input type="checkbox" ${state.onlyStock?'checked':''}> In stock only</label>
    </div><div class="variant-results"></div>`
  function draw(){
    const offer=listings.find(o=>o.url===state.url)
    const rows=offer.options.filter(v=>!state.onlyStock||(!offer.stale&&v.stock==='In stock'))
    const status=offer.stale?'Last known · Check store':'Checked'
    panel.querySelector('.variant-results').innerHTML=`
      <p class="variant-summary" role="status">${rows.length} of ${offer.options.length} options · ${status} ${stamp(offer.checked)}</p>
      ${rows.length?`<div class="shop-list variant-list">${rows.map(v=>{
        const src=Number.isInteger(v.image)&&safeUrl(offer.images?.[v.image])
        const url=new URL(offer.url)
        if(/^\d+$/.test(v.id))url.searchParams.set('variant',v.id)
        return link(url.href,`${src?`<img loading="lazy" referrerpolicy="no-referrer" src="${esc(sized(src,96))}" alt="">`:''}
          <span><strong>${esc(v.name)}</strong><small>${offer.stale?'Check store':esc(v.stock)}</small></span>
          <b>${price(v.price)}</b>${icon('ArrowUpRight',16)}`,'variant-row')
      }).join('')}</div>`:'<p class="hint">No confirmed in-stock options for this listing.</p>'}`
    for(const img of panel.querySelectorAll('.variant-row img'))img.onerror=()=>img.remove()
  }
  panel.querySelector('select').onchange=e=>{state.url=e.target.value;draw()}
  panel.querySelector('input').onchange=e=>{state.onlyStock=e.target.checked;draw()}
  draw()
}
