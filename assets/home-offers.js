import {compareOffers} from '../shopping.js'
import {ayaneoStore,steamStore} from './home-stock.js?v=2'

// Manual US observations are separate from automatic inventory and price history.
export const observed='2026-12-29T20:10:00Z'
const sony='https://direct.playstation.com/'
const microsoft='https://www.microsoft.com/'
const gamestop='https://www.gamestop.com/'
export const consoleStores=[
  {url:sony,name:'PlayStation Direct'},
  {url:microsoft,name:'Microsoft Store'},
  {url:gamestop,name:'GameStop'},
  {url:'https://store.analogue.co/',name:'Analogue Store'},
  {url:'https://atari.com/',name:'Atari'},
  {url:'https://myarcade.com/',name:'My Arcade'},
  {url:'https://videogametrader.com/',name:'Video Game Trader'},
  {url:'https://songbird-productions.com/',name:'Songbird Productions'}
].map(s=>({...s,manualOnly:true}))

const gs=gamestop+'consoles-hardware/'
const series=gs+'xbox-series-x%7Cs/consoles/products/'
const listings={
  'home-intellivision-sprint':[[149.99,'45 games · Two wireless controllers','https://atari.com/products/intellivision-sprint-console']],
  'home-my-arcade-atari-gamestation-pro':[[99.99,'200+ games · Two wireless joysticks','https://myarcade.com/products/atari-gamestation-pro']],
  'home-atari-400-mini':[[119.99,'25 games · USB joystick','https://atari.com/products/atari-400-mini-1']],
  'home-analogue-3d':[[269.99,'Black · Console only','https://store.analogue.co/products/analogue-3d-black']],
  'home-analogue-duo':[[249.99,'USA · Black','https://store.analogue.co/products/analogue-duo-black']],
  'home-atari-2600-plus':[[129.99,'CX40+ joystick · 10-in-1','https://atari.com/products/atari-2600-plus']],
  'home-atari-7800-plus':[[129.99,'Wireless CX78+ gamepad','https://atari.com/products/atari-7800']],
  'home-hyperkin-retron-5':[[179.99,'New · Black','https://videogametrader.com/collections/sega-new-website/products/hyperkin-retron-5-retro-video-gaming-system-black-new']],
  'home-evercade-vs-r':[[149.95,'Tomb Raider bundle','https://songbird-productions.com/product/evercade-vs-r/','Sold out']],
  'home-atari-vcs-base':[[139.99,'Onyx · Console only','https://atari.com/products/atari-vcs-base','Sold out']],
  'home-ps4-pro':[
    [249.99,'Pre-owned · 1 TB',gs+'playstation-4/consoles/products/sony-playstation-4-pro-1tb-console---black/134407.html']
  ],
  'home-ps5':[
    [649,'New · 1 TB disc',sony+'en-us/buy-consoles/playstation5-console-1-tb/']
  ],
  'home-ps5-pro':[
    [899,'New · 2 TB',sony+'en-us/buy-consoles/playstation5-pro-console']
  ],
  'home-xbox-one-x':[
    [309.99,'Pre-owned · 1 TB',gs+'xbox-one/consoles/products/microsoft-xbox-one-x-1tb-console-black/10174659-10174659.html']
  ],
  'home-xbox-series-s':[
    [599.99,'New · 512 GB',series+'microsoft-xbox-series-s-all-digital-console-512gb-ssd---120fps---robot-white/224746.html'],
    [499.99,'From · Robot White',microsoft+'en-us/d/xbox-series-s/942j774tp9jn','Sold out']
  ],
  'home-xbox-series-x':[
    [1089.99,'New · 1 TB disc',series+'microsoft-xbox-series-x-console-1tb-ssd---4k-gaming---120fps---carbon-black/224744.html'],
    [799.99,'New · 1 TB disc',microsoft+'en-us/d/xbox-series-x/8wj714n3rbtl/5L6N','Sold out']
  ],
  'home-am01':[[319,'From · Ryzen 7 5825U',ayaneoStore+'products/ayaneo-retro-mini-pc-am01']],
  'home-am02':[[689,'Ryzen 7 8845HS',ayaneoStore+'products/ayaneo-retro-mini-pc-am02-7840hs','Sold out']],
  'home-am03':[[499,'From · Core i9',ayaneoStore+'products/ayaneo-mini-pc-am03-i9-12900h']],
  'home-am01s':[[639,'From · HX 370',ayaneoStore+'products/ayaneo-retro-mini-pc-am01s-ai-9-hx370']],
  'home-steam-machine':[[1049,'512 GB · Console only',steamStore.url+'hardware/steammachine']]
}

export function withConsoleOffers(d,stores,disabled,now=Date.now()){
  if(!d.home||!Object.hasOwn(listings,d.id)||d.manual)return d
  const shopping=[...d.shopping]
  for(const [price,configuration,url,status='Check store'] of listings[d.id]){
    const root=new URL(url).origin+'/'
    const store=stores.find(s=>s.url===root)
    if(!store||disabled.has(root))continue
    const index=shopping.findIndex(o=>o.url===url)
    if(index>=0){
      if(!shopping[index].stale||Date.parse(shopping[index].checked)>=Date.parse(observed))continue
      shopping.splice(index,1)
    }
    const age=now-Date.parse(observed)
    shopping.push({name:store.name,configuration,url,price,firstParty:![gamestop,'https://videogametrader.com/','https://songbird-productions.com/'].includes(root),lastSoldOut:status==='Sold out',
      stock:age>86400000?'Check store':status,checked:observed,snapshot:true,stale:age>7*86400000})
  }
  // A confirmed sellout shouldn't displace an alternative with local availability.
  shopping.sort((a,b)=>Number(a.stale)-Number(b.stale)||
    Number(a.lastSoldOut||a.stock==='Sold out')-Number(b.lastSoldOut||b.stock==='Sold out')||compareOffers(a,b))
  const best=shopping[0]
  if(!best?.snapshot)return {...d,shopping}
  return {...d,shopping,price:best.stale?null:best.price,stock:best.stock,checked:best.checked,
    status:best.stale?'Last listed':undefined}
}
