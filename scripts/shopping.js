import {deviceKey,normalize} from '../lib.js'
import {compareOffers,defaultStores,makers} from '../shopping.js'
import {accessories,attachAccessories} from './accessories.js'
import {offers} from './parse.js'
import {download} from './download.js'
import {galleryImages,productOptions} from './product-options.js'

// Only preconfigured hosts use the inventory loader. Custom domains and
// redirects go through the same pinned public-address checks as publishers.
export async function loadStore(url,load,read=download){
  const builtIn=defaultStores.some(s=>s.url===url)
  const deadline=Date.now()+30000
  const get=async path=>{
    if(Date.now()>deadline)throw Error('Inventory check timed out')
    if(builtIn)return JSON.parse(await load(url+path))
    const response=await read(url+path)
    const domain=u=>new URL(u).hostname.replace(/^www\./,'')
    if(domain(response.url)!==domain(url))throw Error('Unexpected storefront redirect')
    return JSON.parse(response.body)
  }
  if(!builtIn&&(await get('cart.js')).currency!=='USD')throw Error('USD storefront required')
  const products=[],seen=new Set()
  for(let page=1;page<=4;page++){
    try{
      const data=await get('products.json?limit=250'+(page===1?'':'&page='+page))
      if(!Array.isArray(data.products))throw Error('No product feed')
      const fresh=data.products.filter(p=>p?.handle&&!seen.has(p.handle))
      if(!fresh.length&&data.products.length)break
      for(const p of fresh){
        seen.add(p.handle)
        products.push(p)
      }
      if(data.products.length<250)return {products,partial:false}
    }catch(error){
      if(page===1)throw error
      break
    }
  }
  return {products,partial:true}
}

export function storeMatches(url,data,devices){
  const exact=new Map(devices.map(d=>[d.url,d]))
  const models=devices.map(d=>({d,key:deviceKey(d)})).sort((a,b)=>b.key.length-a.key.length)
  const items={}
  for(const p of data.products){
    if(!/^[a-z0-9_-]+$/i.test(p?.handle)||!Array.isArray(p.variants)||!p.variants.length||typeof p.title!=='string')continue
    const target=url+'products/'+p.handle
    let device=exact.get(target)
    if(!device){
      const description=p.title+' '+p.handle.replaceAll('-',' ')
      if(!p.title||accessories.test(description)||/\b(?:handles?|tf\s*cards?|3d printed|for|memory cards?|sdcard|mod kit)\b/i.test(description))continue
      const title=normalize(p.title.replaceAll('+',' plus '))
      // Match the complete brand + model, preferring the most specific model.
      // Reject unknown suffixes instead of assigning a Pro or Mini to its base.
      const candidate=models.find(m=>m.key.length>=5&&title.includes(m.key))
      if(!candidate)continue
      const tail=title.split(candidate.key)[1]
      if(tail&&!/^(?:retro|handheld|portable|gaming|game|console|android|linux|dual|open|classicgame|horizontal|vertical|preorder|presale|oled|ips|with|rk\d|t\d{3}|\d{2,3}(?:inch|gb|grom|amoled|ips|oled|lcd))/.test(tail))continue
      device=candidate.d
    }
    const variants=p.variants.filter(v=>v&&!/(?:\b(?:no|without) (?:console|device|machine|handheld)|\bonly\b.*\b(?:card|bag|case|grip|glass)|(?:card|bag|case|grip|glass|protector) only\b)/i.test(v.title))
    const result=offers({products:[{...p,variants}]},[{url:target,id:'match'}]).match
    if(!result)continue
    const entry={...result,url:target,model:deviceKey(device)}
    if(Object.hasOwn(makers,new URL(url).hostname)&&target===device.url){
      entry.images=galleryImages(p,url)
    }
    const options=productOptions(p,variants,entry.images)
    if(options.length)entry.options=options
    if(!Object.hasOwn(items,device.id)||compareOffers(entry,items[device.id])<0)items[device.id]=entry
  }
  return items
}

export function storeSnapshot(url,data,catalog,previous,checked){
  if(!data)return {...previous,failed:true,attempted:checked}
  const items=storeMatches(url,data,catalog)
  if(Object.hasOwn(makers,new URL(url).hostname))attachAccessories(url,data.products,catalog,items)
  return {items,checked,partial:data.partial}
}
