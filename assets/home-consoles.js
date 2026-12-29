import {homeInventory,ayaneoStore,steamMachineUrl,steamStore} from './home-stock.js'
import {normalize,safeUrl,aggregate,isGuide} from '../lib.js'

const video=(publisher,id,label='Video review')=>({publisher,label,url:'https://www.youtube.com/watch?v='+id})
const article=(publisher,url,label='Written review')=>({publisher,url,label})
const mini=(model,processor,gpu,slug,description,reviews)=>({
  id:'home-'+model.toLowerCase(),brand:'AYANEO',name:model,form:'Mini PC',os:'Windows',
  chip:processor,gpu,description,reviews,url:ayaneoStore+'products/'+slug
})

export const systems=[
  {id:'home-ps4-pro',brand:'Sony',name:'PlayStation 4 Pro',form:'Home console',
    os:'PlayStation',chip:'AMD Jaguar · 8 cores',gpu:'AMD Radeon · 4.2 TFLOPS',
    year:2016,launchPrice:399.99,url:'https://www.playstation.com/en-us/ps4/ps4-pro/',
    description:'Enhanced PS4 games can run at higher resolutions or smoother frame rates. The drive plays standard Blu-ray discs.',
    photoSource:'https://gmedia.playstation.com/is/image/SIEPDC/ps4-pro-console-01-en-26oct18?fmt=png-alpha&wid=1000',
    reviews:[article('TechRadar','https://www.techradar.com/reviews/ps4-pro'),video('IGN','jfVCn8qJ690')]},
  {id:'home-ps5',brand:'Sony',name:'PlayStation 5',form:'Home console',
    os:'PlayStation',chip:'AMD Zen 2 · 8 cores',gpu:'AMD RDNA 2 · 10.28 TFLOPS',
    year:2020,launchPrice:499.99,url:'https://www.playstation.com/en-us/ps5/',
    description:'The disc model launched alongside a Digital Edition. The photo shows the slimmer disc model.',
    photoSource:'https://gmedia.playstation.com/is/image/SIEPDC/ps5-slim-edition-left-image-block-01-en-24jun24?fmt=png-alpha&wid=1000',
    reviews:[article('TechRadar','https://www.techradar.com/reviews/ps5'),video('IGN','QoAZEK52zRc')]},
  {id:'home-ps5-pro',brand:'Sony',name:'PlayStation 5 Pro',form:'Home console',
    os:'PlayStation',chip:'AMD Zen 2 · 8 cores',gpu:'AMD Radeon · 16.7 TFLOPS',
    year:2024,launchPrice:699.99,url:'https://www.playstation.com/en-us/ps5/ps5-pro/',
    description:'A 2 TB SSD, improved ray tracing and PSSR upscaling for supported games. The disc drive and vertical stand are sold separately.',
    photoSource:'https://media.direct.playstation.com/is/image/sierialto/PS5-Pro-2TB-Hero-4-forward-view-with-dualsense?fmt=png-alpha&wid=1200',
    reviews:[article('TechRadar','https://www.techradar.com/gaming/ps5-pro-review'),video('IGN','_9v9hXsnzqk')]},
  {id:'home-xbox-one-x',brand:'Microsoft',name:'Xbox One X',form:'Home console',
    os:'Xbox',chip:'AMD Jaguar · 8 cores',gpu:'AMD Radeon · 6 TFLOPS',
    year:2017,launchPrice:499.99,url:'https://news.xbox.com/en-us/2017/06/11/xbox-one-x-e3-2017/',
    description:'A 4K upgrade to the Xbox One family with a 1 TB hard drive and an Ultra HD Blu-ray drive.',
    photoSource:'https://commons.wikimedia.org/wiki/File:Microsoft-Xbox-One-X-Console-Set.jpg',
    reviews:[article('TechRadar','https://www.techradar.com/reviews/xbox-one-x'),video('IGN','4AVra_cGnxI')]},
  {id:'home-xbox-series-s',brand:'Microsoft',name:'Xbox Series S',form:'Home console',
    os:'Xbox',chip:'AMD Zen 2 · 8 cores',gpu:'AMD RDNA 2 · 4 TFLOPS',
    year:2020,launchPrice:299.99,url:'https://www.xbox.com/en-US/consoles/xbox-series-s',
    description:'The all-digital Series S targets 1440p gaming. The original white model has a 512 GB SSD.',
    photoSource:'https://cms-assets.xboxservices.com/assets/07/a9/07a93846-20c6-4ccd-9b0a-88718a99f894.png?n=389964_Hero-Gallery-0_A2_857x676.png',
    reviews:[article('TechRadar','https://www.techradar.com/reviews/xbox-series-s'),video('IGN','2HnvmVtEqUg')]},
  {id:'home-xbox-series-x',brand:'Microsoft',name:'Xbox Series X',form:'Home console',
    os:'Xbox',chip:'AMD Zen 2 · 8 cores',gpu:'AMD RDNA 2 · 12 TFLOPS',
    year:2020,launchPrice:499.99,url:'https://www.xbox.com/en-US/consoles/xbox-series-x',
    description:'The original black model pairs a 1 TB SSD with an Ultra HD Blu-ray drive. Microsoft also offers a digital edition.',
    photoSource:'https://cms-assets.xboxservices.com/assets/68/a0/68a0e50d-0d13-42b1-8498-e55cef8a9133.png?n=642227_Hero-Gallery-0_A2_857x676.png',
    reviews:[article('TechRadar','https://www.techradar.com/reviews/xbox-series-x'),video('IGN','SW7bpujoqPo')]},
  {id:'home-steam-machine',name:'Steam Machine',brand:'Valve',form:'Home console',
    chip:'AMD Zen 4 · 6 cores',gpu:'AMD RDNA 3 · 28 CUs',os:'SteamOS',url:steamMachineUrl,
    description:'A living-room PC that boots into SteamOS. The price shown is for the 512 GB model without a controller.',
    reviews:[
      article('PC Gamer','https://www.pcgamer.com/hardware/gaming-pcs/steam-machine-review-2026/'),
      article('Tom’s Hardware','https://www.tomshardware.com/video-games/console-gaming/valve-steam-machine-review'),
      video('Digital Foundry','WhWtLi_FqLo','Video review · Game performance'),
      video('Retro Game Corps','wZ8vg2_miRk','Video · Emulation tests'),
      video('Retro Game Corps','ucqx9P29CXE','Video · Emulation setup guide')
    ]},
  mini('AM01','Ryzen 7 5825U','Radeon Vega 8','ayaneo-retro-mini-pc-am01',
    'A compact, classic Mac-inspired PC. The store lists the 5825U version. Earlier AM01 reviews cover different processors.',[
      article('Windows Central','https://www.windowscentral.com/hardware/computers-desktops/ayaneo-retro-mini-pc-am01-review'),
      video('Retro Game Corps','-DciOw8yFfg'),video('GameXData','tEEJxkJWlFY')
    ]),
  mini('AM02','Ryzen 7 8845HS','Radeon 780M','ayaneo-retro-mini-pc-am02-7840hs',
    'A console-style mini PC with a built-in status touchscreen. The current listing is for the 8845HS refresh. Reviews cover the earlier 7840HS model.',[
      article('PC Gamer','https://www.pcgamer.com/hardware/gaming-pcs/ayaneo-retro-mini-am02/'),
      article('Liliputing','https://liliputing.com/ayaneo-retro-mini-pc-am02-review/'),
      video('Rozetked','4Im5sOPWPXI','Video review · External GPU tests')
    ]),
  mini('AM03','Intel Core i9-12900H','Intel Iris Xe','ayaneo-mini-pc-am03-i9-12900h',
    'An Intel mini PC with a retro desktop design. The barebones kit needs memory, storage and an operating system.',[
      article('Inspiration Grid','https://theinspirationgrid.com/editorial/ayaneo-am03-review-a-mini-pc-designed-to-be-seen/'),
      video('ETA PRIME','UNLi9pN-tTU','Video · Emulation tests'),video('Retro Gaming Consoles','zS2abVgDYSI')
    ]),
  mini('AM01S','Ryzen AI 9 HX 370','Radeon 890M','ayaneo-retro-mini-pc-am01s-ai-9-hx370',
    'The flip-up screen can act as a second Windows display while you play on a TV. Check the configuration for included memory and storage.',[
      video('ETA PRIME','1bClmEQPRqQ','Video · Flip screen and game tests'),
      video('TechCravers','t5l2iAoIKZs','Video review · Games and emulation')
    ])
]

// Home edits share the signed catalog file with handhelds, keyed by stable ID.
export function homeModels({edits=[],removed=[]}={}){
  const models=new Map(systems.map(d=>[d.id,d]))
  for(const edit of edits){
    if(!edit.home)continue
    const original=models.get(edit.id)
    models.set(edit.id,{...original,...edit,reviews:original?.reviews||[]})
  }
  return [...models.values()].filter(d=>!removed.includes(d.id))
}

export function homeCatalog(catalog,sources=[],stories=[],{feeds={},stores=[steamStore,{name:"AYANEO",url:ayaneoStore}],disabled=new Set(),now,ratings={},personal=[],models=systems}={}){
  const win=catalog.find(d=>d.id==='anbernic-win600')
  const devices=models.map(d=>({...d,screen:[],panel:'Unknown',...homeInventory(d,feeds,stores,disabled,now)}))
  if(win)devices.splice(devices.findIndex(d=>d.id==='home-steam-machine')+1,0,{...win,name:'WIN600',form:'Dockable PC',gpu:'Radeon Vega 3',
    description:'A handheld Windows PC that connects to a TV or monitor using a compatible video adapter. Pricing and availability follow the handheld listing.',
    reviews:[article('Retro Handhelds','https://retrohandhelds.gg/rh-reviews-the-anbernic-win600/'),
      video('Retro Game Corps','-W8WFn2gZBg'),...win.reviews.map(r=>({...r,publisher:sources.find(s=>s.id===r.source)?.name,label:r.title||r.kind}))]})
  return devices.map(d=>{
    const reviews=new Map()
    const name=new RegExp('\\b'+d.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replaceAll(' ','\\s*')+'\\b','i')
    // Generic console names also occur in game reviews. Use curated hardware coverage.
    const fresh=d.launchPrice?[]:stories.filter(a=>name.test(a.title)&&/\breview\b|hands.on|performance test/i.test(a.title)&&
      !/\b(case|stand|skin|accessory|accessories) review\b/i.test(a.title))
      .map(a=>({...a,publisher:sources.find(s=>s.id===a.source)?.name}))
    const manual=personal.filter(r=>r.device===d.id).map(r=>({...r,publisher:sources.find(s=>s.id===r.source)?.name}))
    for(const r of [...d.reviews,...fresh,...manual]){
      if(!r.publisher||!safeUrl(r.url))continue
      const source=sources.find(s=>normalize(s.name)===normalize(r.publisher))
      if(source&&!source.active)continue
      const kind=r.kind||r.label||(r.url.includes('youtube.com')?'Video':'Review')
      reviews.set(r.url,{...r,kind,source:r.source||source?.id,
        score:isGuide({kind})?null:r.score??ratings[r.url]?.score??null})
    }
    const links=[...reviews.values()]
    return {...d,home:true,...aggregate(links),layout:d.layout||(d.id==='home-am01s'?'Built-in + TV':win&&d.id===win.id?'Single screen':'TV / monitor'),
      reviews:links}
  })
}

export const homeText=d=>[d.brand,d.name,d.name.replace('PlayStation','PS'),d.form,d.chip,d.gpu,d.os,'home consoles TV',d.os==='SteamOS'?'Linux':'',d.chip.startsWith('Ryzen')?'AMD':''].join(' ')
const keys={Brand:'brand',Availability:'stock','Form factor':'form','Operating system':'os',
  'Screen layout':'layout',Chipset:'chip',Graphics:'gpu','Launch year':'year'}
export function homeMatches(d,group,v){
  if(group==='Review score')return v==='Unscored'?!d.count:d.count>0&&(v==='Any score'||d.score>=Number(v[0]))
  if(group==='Coverage')return d.reviews.some(r=>r.url.includes('youtube.com')===(v==='Video'))
  return Boolean(keys[group])&&String(d[keys[group]])===v
}

export function homeGroups(devices,groups){
  const options={}
  for(const [label,key] of Object.entries(keys)){
    const values=[...new Set(devices.map(d=>d[key]).filter(Boolean).map(String))].sort()
    options[label]=label==='Launch year'?values.reverse():values
  }
  options.Availability=[...groups.Availability,'Untracked']
  options['Review score']=groups['Review score']
  options.Coverage=['Written','Video']
  return options
}

export const homePhoto=d=>d.home&&!d.image&&systems.some(model=>model.id===d.id)?'assets/devices/'+d.id+(d.id==='home-steam-machine'?'.jpg':'.png'):''
export const homeArt=d=>!homePhoto(d)?'':' home-art'+(d.id==='home-steam-machine'?' steam-art':d.launchPrice?' reference-art':'')
export function inventoryNote(d,{stamp,price}){
  if(d.launchPrice&&!d.shopping.length)return 'US launch · '+d.year+' · '+price(d.launchPrice)
  const last=d.shopping?.[0]
  if(!Number.isFinite(Date.parse(last?.checked)))return d.status||'No recent inventory check'
  const time=stamp(Date.parse(last.checked))
  if(!last.stale)return last.name+' · Checked '+time+' · USD'
  return (d.status||'Out of date')+' · Last seen '+price(last.price)+' · '+last.stock+' · '+time
}
