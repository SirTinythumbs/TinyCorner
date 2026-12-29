import {safeUrl} from '../lib.js'
import {offers} from './parse.js'

// Retain the order of the manufacturer's product gallery. Only store URLs
// here. The browser requests photos when a visitor opens the product.
export function galleryImages(product,root){
  const images=new Set()
  for(const image of [...(Array.isArray(product.images)?product.images:[]),
    ...product.variants.map(v=>v?.featured_image)]){
    const src=safeUrl(image?.src)
    if(!src)continue
    const url=new URL(src)
    if(url.hostname==='cdn.shopify.com'||url.origin===new URL(root).origin)images.add(src)
  }
  return [...images]
}

export function productOptions(product,variants,images=[]){
  const rows=[]
  for(const v of variants){
    if(!v||typeof v.available!=='boolean')continue
    const name=String(v.title||[v.option1,v.option2,v.option3].filter(Boolean).join(' / ')).trim()
    if(!name||/^default title$/i.test(name))continue
    const id=/^\d+$/.test(String(v.id))?String(v.id):undefined
    const item={...product,title:product.title+' '+name,variants:[v]}
    const result=offers({products:[item]},[{url:'/'+item.handle,id:'option'}]).option
    if(!result)continue
    const img=v.featured_image?.src||(id&&Array.isArray(product.images)&&
      product.images.find(i=>i?.variant_ids?.some?.(other=>String(other)===id))?.src)
    const index=images.indexOf(img)
    rows.push({id,name,price:result.price,stock:result.stock,image:index<0?undefined:index})
  }
  return rows
}
