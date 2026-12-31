import {aggregate,deviceKey,isGuide,normalize,reviewMatch,safeUrl} from '../lib.js'
import {homeInventory} from './home-stock.js?v=3'

// Only pair products that the manufacturer lists as compatible. Never infer a
// fit from similar model names, or include the controller in its own add-ons.
export function pairAccessories(models,items){
  for(const d of models){
    const parent=items[d.id]
    if(!parent||!d.related)continue
    const extras=[]
    for(const id of d.related){
      const other=models.find(model=>model.id===id)
      const item=items[id]
      if(!other||!item||id===d.id||item.url!==other.url||new URL(item.url).origin!==new URL(parent.url).origin)continue
      extras.push({name:other.brand+' '+other.name,url:item.url,image:item.images?.[0]||other.image,
        price:item.price,stock:item.stock,checked:item.checked,snapshot:item.snapshot})
    }
    if(extras.length)parent.accessories=extras
  }
}

// Storefront observations are a dated fallback until the first inventory
// import. Do not turn color names into invented SKU prices or stock checks.
function initialOffers({products,checked},now){
  const items={}
  for(const d of products){
    if(!d.price||!checked)continue
    items[d.id]={url:d.url,checked,price:d.price,
      stock:now-Date.parse(checked)>86400000?'Check store':d.stock||'Check store',
      snapshot:true,configuration:'Starting price',colors:d.colors}
  }
  pairAccessories(products,items)
  return items
}

export function accessoryCatalog(data,{feeds={},stores=[],disabled=new Set(),sources=[],stories=[],personal=[],ratings={},now=Date.now()}={}){
  const initial=initialOffers(data,now)
  const fresh=new Map()
  for(const article of stories){
    const model=accessoryReviewMatch(article.title,data.products)
    if(!model)continue
    if(!fresh.has(model.id))fresh.set(model.id,[])
    fresh.get(model.id).push(article)
  }
  return data.products.map(d=>{
    const links=new Map()
    for(const r of [...(d.reviews||[]),...(fresh.get(d.id)||[]),...personal.filter(r=>r.device===d.id)]){
      const source=sources.find(s=>r.source?s.id===r.source:s.name===r.publisher)
      if((r.source&&!source)||source?.active===false||!safeUrl(r.url))continue
      const score=r.manual?r.score:ratings[r.url]?.score??r.score??links.get(r.url)?.score
      links.set(r.url,{...r,source:source?.id,publisher:source?.name||r.publisher,
        score:isGuide(r)?null:score??null})
    }
    const reviews=[...links.values()]
    const model={...d,accessory:true,managed:true,reviews,...aggregate(reviews)}
    const inventory=homeInventory(model,feeds,stores,disabled,now)
    const root=new URL(d.url).origin+'/'
    const store=stores.find(s=>s.url===root)
    const fallback=initial[d.id]
    if(!inventory.shopping.length&&store&&!disabled.has(root)&&fallback){
      const stale=now-Date.parse(fallback.checked)>7*86400000
      inventory.shopping.push({...fallback,name:store.name,firstParty:true,stale})
      inventory.checked=fallback.checked
      inventory.price=stale?null:fallback.price
      inventory.stock=fallback.stock
      inventory.status='Last listed'
    }
    return {...model,...inventory}
  })
}

// Keep the G8+ distinct from the original, and clips from the gamepad they fit.
export function accessoryReviewMatch(title,models){
  if(!/\breview\b|hands.on|first look|first impressions|deep dive|in.depth/i.test(title))return
  const name=title.replaceAll('+',' Plus ')
  const product=reviewMatch(name,models)
  if(!product)return
  if(/controller/i.test(product.form)&&/\b(?:clip|mount|case|skin|cover)\b/i.test(name))return
  const tail=normalize(name).split(deviceKey(product))[1]
  if(/^(?:pro|plus|lite|mini|max|ultra|\d)/.test(tail))return
  return product
}

const fields={Brand:'brand','Accessory type':'form','Compatible with':'platforms',Connection:'connections',Availability:'stock'}
export function accessoryGroups(devices,groups){
  const options={}
  for(const [label,key] of Object.entries(fields)){
    options[label]=[...new Set(devices.flatMap(d=>d[key]))].sort()
  }
  options.Availability=groups.Availability
  options['Review score']=groups['Review score']
  options.Coverage=['Written','Video']
  return options
}
export function accessoryMatches(d,g,v){
  if(g==='Coverage')return d.reviews.some(r=>r.url.includes('youtube.com')===(v==='Video'))
  if(g==='Review score')return v==='Unscored'?!d.count:d.count>0&&(v==='Any score'||d.score>=Number(v[0]))
  const value=d[fields[g]]
  return Array.isArray(value)?value.includes(v):value===v
}
export const accessoryText=d=>[d.brand,d.name,d.form,...d.platforms,...d.connections,d.description,
  /controller/i.test(d.form)?'gamepad':'',
  d.form==='Phone mount'?'phone clip':'',d.platforms.includes('iOS')?'iPhone':''].join(' ')
