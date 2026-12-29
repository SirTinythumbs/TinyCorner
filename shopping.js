import {deviceKey} from './lib.js'

export const makers={
  'www.goretroid.com':'Retroid','www.ayntec.com':'AYN','anbernic.com':'Anbernic',
  'www.trimuistore.com':'TrimUI','powkiddy.com':'Powkiddy','mangmi.com':'MANGMI',
  'shop.ayaneo.com':'AYANEO','shop.magicx.team':'MagicX'
}
export const defaultStores=Object.entries({...makers,
  'www.keepretro.com':'KeepRetro','www.whatgeek.com':'WhatGeek','www.litnxt.com':'LITNXT'
}).map(([host,name])=>({name,url:'https://'+host+'/'}))

export const searchStores=[
  ['Walmart','https://www.walmart.com/','search?q='],
  ['Amazon','https://www.amazon.com/','s?k='],
  ['AliExpress','https://www.aliexpress.com/','wholesale?SearchText='],
  ['GameStop','https://www.gamestop.com/','search/?q='],
  ['Best Buy','https://www.bestbuy.com/','site/searchpage.jsp?st=']
].map(([name,url,path])=>({name,url,path}))

export function storeSearch(store,device){
  return store.url+store.path+encodeURIComponent(device.brand+' '+device.name)
}

const ranks=['In stock','Pre-order','Backorder','Sold out']
export function compareOffers(a,b){
  const rank=o=>o.stale?6:ranks.includes(o.stock)?ranks.indexOf(o.stock):5
  return rank(a)-rank(b)||(a.price??Infinity)-(b.price??Infinity)
}

export function shoppingRows(device,stores,disabled,snapshot={},now=Date.now()){
  const rows=[]
  for(const store of stores){
    if(disabled.has(store.url))continue
    const feed=snapshot[store.url]
    const match=feed?.items?.[device.id]
    const direct=device.url.startsWith(store.url+'products/')
    let offer
    if(match&&match.model===deviceKey(device)&&match.url.startsWith(store.url+'products/')){
      offer=match
    }else if(direct&&(!feed||feed.failed||feed.partial||device.manual)){
      const {url,price,stock,checked}=device
      offer={url,price,stock,checked}
    }
    if(!offer)continue
    const stale=Boolean(feed?.failed)||!Number.isFinite(Date.parse(offer.checked))||now-Date.parse(offer.checked)>86400000
    rows.push({...offer,name:store.name,stale,firstParty:Object.hasOwn(makers,new URL(store.url).hostname)})
  }
  return rows.sort(compareOffers)
}
