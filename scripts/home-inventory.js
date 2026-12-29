import {deviceKey} from '../lib.js'
import {steamMachineUrl} from '../assets/home-stock.js'
import {systems} from '../assets/home-consoles.js'
import {storeMatches} from './shopping.js'
import {makers} from '../shopping.js'
import {attachAccessories} from './accessories.js'

// The US 512 GB standalone package. Never substitute a controller bundle or a different capacity.
export const steamPackage=1629447
const steam=systems.find(d=>d.url===steamMachineUrl)
const packages='https://store.steampowered.com/api/packagedetails?packageids='+steamPackage+'&cc=us&l=english'
const hardware='https://api.steampowered.com/IStoreBrowseService/GetHardwareItems/v1/?input_json='+
  encodeURIComponent(JSON.stringify({packageid:[steamPackage],context:{country_code:'US',language:'english'}}))

export async function steamSnapshot(load,previous,checked,models=systems){
  if(!models.some(d=>d.id===steam.id&&d.url===steam.url&&deviceKey(d)===deviceKey(steam)))return {checked,items:{}}
  try{
    const [pricing,availability]=await Promise.all([packages,hardware].map(async url=>JSON.parse(await load(url))))
    const pkg=pricing[steamPackage],price=pkg?.data?.price
    const stock=availability.response?.details?.find(row=>row.packageid===steamPackage)
    if(!pkg?.success||!/^Steam Machine 512\s*GB$/i.test(pkg.data?.name)||
      price?.currency!=='USD'||!Number.isSafeInteger(price.final)||price.final<=0||
      stock?.allow_purchase_in_country!==true||typeof stock.inventory_available!=='boolean'||
      stock.account_restricted_from_purchasing||stock.requires_reservation)throw Error('Incomplete US offer')
    const item={model:deviceKey(steam),url:steam.url,price:price.final/100,checked,
      stock:stock.inventory_available?'In stock':'Sold out'}
    return {checked,items:{[steam.id]:item}}
  }catch{
    return {...previous,attempted:checked,failed:true}
  }
}

// Reuse the same AYANEO catalog and variant pricing as handhelds. Only exact listings
// qualify: the AM01S in particular has multiple processors on separate product pages.
export function addHomeOffers(root,data,snapshot,previous,models=systems){
  if(!data||snapshot.failed)return snapshot
  const maker=Object.hasOwn(makers,new URL(root).hostname)
  const devices=maker?models.filter(d=>d.url.startsWith(root)):models
  if(!devices.length)return snapshot
  // Don't assign similarly named refreshes or bundles to the manufacturer's base model.
  const products=data.products.filter(p=>(!maker||devices.some(d=>d.url===root+'products/'+p?.handle))&&
    Array.isArray(p?.variants)&&p.variants.every(v=>v&&typeof v.available==='boolean'))
  const prices=storeMatches(root,{products},devices)
  if(maker)attachAccessories(root,data.products,devices,prices)
  for(const d of devices){
    const match=prices[d.id]
    if(match){
      snapshot.items[d.id]={...match,checked:snapshot.checked}
    }else if((maker||snapshot.partial)&&previous?.items?.[d.id]){
      snapshot.items[d.id]={...previous.items[d.id],failed:true}
    }
  }
  return snapshot
}
