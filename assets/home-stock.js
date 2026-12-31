import {deviceKey} from '../lib.js'
import {compareOffers} from '../shopping.js'

export const steamStore={name:'Steam',url:'https://store.steampowered.com/'}
export const steamMachineUrl=steamStore.url+'hardware/steammachine'
export const ayaneoStore='https://shop.ayaneo.com/'

// Steam hardware has no Shopify handle. Limit this exception to the reviewed model.
export function trackedListing(device,root,url){
  if(device.accessory||device.id.startsWith('accessory-'))return url===device.url&&url.startsWith(root+'products/')
  return root===steamStore.url?
    device.id==='home-steam-machine'&&url===steamMachineUrl&&device.url===url:
    Boolean(url?.startsWith(root+'products/'))&&(!device.id.startsWith('home-')||!device.url.startsWith(root)||url===device.url)
}

export function homeInventory(d,feeds,stores,disabled,now=Date.now()){
  const root=new URL(d.url).origin+'/'
  const shopping=[]
  for(const store of stores){
    if(disabled.has(store.url))continue
    const feed=feeds[store.url],item=feed?.items?.[d.id]
    const checked=Date.parse(item?.checked)
    if(!item||item.model!==deviceKey(d)||!trackedListing(d,store.url,item.url)||
      !Number.isFinite(checked)||!Number.isFinite(item.price)||item.price<=0)continue
    const failed=Boolean(feed.failed||item.failed)
    shopping.push({...item,name:store.name,firstParty:store.url===root,
      stale:failed||now-checked>86400000,failed})
  }
  shopping.sort(compareOffers)
  const best=shopping[0],feed=feeds[root]
  const empty={price:null,stock:'Check store',shopping}
  if(!best){
    if(d.manual&&!stores.some(s=>s.url===root)&&(d.price||d.stock!=='Check store')){
      return {...empty,price:d.price,stock:d.stock,status:'Owner update · '+new Date(d.checked).toLocaleDateString()}
    }
    if(d.launchPrice||d.retro)return {...empty,stock:'Untracked'}
    if(!stores.some(s=>s.url===root)||disabled.has(root))return {...empty,status:'Store disabled'}
    return {...empty,status:feed?.failed?'Check failed':feed?.checked?'Listing unavailable':'Awaiting check'}
  }
  return {...empty,checked:best.checked,...(best.stale?
    {status:best.failed?'Check failed':'Out of date'}:{price:best.price,stock:best.stock})}
}
