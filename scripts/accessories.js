import {normalize,safeUrl} from '../lib.js'
import {offers} from './parse.js'
import {compareOffers} from '../shopping.js'
import {productOptions} from './product-options.js'

export const accessories=/\b(?:cases?|bags?|grips?|protectors?|film|skins?|docks?|chargers?|charging|stands?|holders?|buttons?|caps?|cables?|adapters?|accessor(?:y|ies)|replacement|shells?|straps?|keychains?|screen glass|pouch|thumbsticks?|joysticks?|parts?|batter(?:y|ies)|sd cards?|carrying|earphones?|controllers?|tempered|covers?|repair|deposit|stickers?|lanyards?|sleeves?|stylus|kickstands?|hubs?)\b/i

// Manufacturers often omit the brand or abbreviate the product family.
function modelNames(device){
  const names=device.name.split(/\s*\/\s*/)
  if(device.brand==='Retroid'){
    if(names[0]==='Pocket 4')names[1]='Pocket 4 Pro'
    for(const name of [...names]){
      const model=name.replace(/^Pocket /i,'')
      names.push('RP'+model)
      if(!/^\d/.test(model))names.push(model)
    }
  }
  if(device.brand==='Anbernic'&&names[1]==='Vita Pro')names[1]='RG Vita Pro'
  return names.map(normalize).filter(n=>n.length>=3)
}

// Consume the longest complete model at each position. A Duo Lite grip
// must not match Duo, but a "Duo and Duo Lite" case fits both.
function mentioned(text,names){
  const words=text.toLowerCase().replace(/\+/g,' plus ').match(/[a-z0-9]+/g)||[]
  const ids=new Set()
  for(let i=0;i<words.length;i++){
    let key='',last=i,match
    for(let j=i;j<words.length&&key.length<60;j++){
      key+=words[j]
      if(names.has(key)){last=j;match=names.get(key)}
    }
    if(match&&!/^(?:pro|lite|mini|plus|portal|max|ultra|xl|2024|2025|2026)$/.test(words[last+1]))ids.add(match)
    i=last
  }
  return ids
}

function linkedHandles(html,root){
  const handles=new Set()
  if(typeof html!=='string')return handles
  for(const [,href] of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"']+)["']/gi)){
    try{
      const u=new URL(href,root)
      const handle=u.pathname.match(/\/products\/([\w-]+)\/?$/)?.[1]
      if(handle&&u.origin===new URL(root).origin)handles.add(handle)
    }catch{ /* Ignore broken description links. */ }
  }
  return handles
}

function thumbnail(root,product,variants){
  const ids=new Set(variants.map(v=>v.variant.id).filter(Boolean))
  const images=Array.isArray(product.images)?product.images:[]
  const matches=img=>Array.isArray(img?.variant_ids)&&img.variant_ids.some(id=>ids.has(id))
  for(const img of [...images.filter(matches),...images.filter(i=>!i?.variant_ids?.length),...images]){
    const src=safeUrl(img?.src)
    if(!src)continue
    const url=new URL(src)
    if(url.hostname==='cdn.shopify.com'||(url.origin===new URL(root).origin&&url.pathname.startsWith('/cdn/shop/'))){
      url.searchParams.set('width','160')
    }else if(url.origin!==new URL(root).origin)continue
    return url.href
  }
}

export function attachAccessories(root,products,catalog,items){
  const names=new Map(),links=new Map(),devices=new Set(catalog.map(d=>d.url))
  const pages=new Map(products.map(p=>[root+'products/'+p.handle,p]))
  for(const d of catalog){
    if(!d.url.startsWith(root+'products/'))continue
    for(const name of modelNames(d))names.set(name,d.id)
    if(items[d.id]?.url===d.url)links.set(d.id,linkedHandles(pages.get(d.url)?.body_html,root))
  }
  for(const p of products){
    const url=root+'products/'+p.handle
    if(devices.has(url)||!/^[\w-]+$/.test(p.handle)||typeof p.title!=='string'||!Array.isArray(p.variants))continue
    if(!accessories.test(p.title)||/\b(?:deposit|repair|service|warranty|shipping fee|console bundle)\b/i.test(p.title))continue
    const models=mentioned(p.title,names)
    const variants=p.variants.filter(v=>v&&typeof v.available==='boolean').map(v=>({
      variant:v,models:mentioned(String(v.title||''),names)
    }))
    const perModel=variants.some(v=>v.models.size)
    for(const [id,handles] of links){
      const selected=perModel?variants.filter(v=>v.models.has(id)):variants
      if(!perModel&&!models.has(id)&&!handles.has(p.handle))continue
      if(!selected.length)continue
      const offer=offers({products:[{...p,variants:selected.map(v=>v.variant)}]},[{id:'item',url}]).item
      if(!offer)continue
      const rows=items[id].accessories??=[]
      if(rows.some(row=>row.url===url))continue
      const options=productOptions(p,selected.map(v=>v.variant))
      rows.push({...offer,name:p.title.trim().slice(0,140),url,image:thumbnail(root,p,selected),
        options:options.length?options:undefined})
    }
  }
  for(const item of Object.values(items))item.accessories?.sort(compareOffers)
}
