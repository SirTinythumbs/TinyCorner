// Only public GitHub metadata and image files. Never run code from app repos.
import {readFile,rename,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import {directory,mediaKey,validRepo} from '../assets/companions.js'

const raw='https://raw.githubusercontent.com/'
export function candidates(repo,markdown,tree){
  const paths=[]
  const add=src=>{
    if(!src||/badge|shield|obtainium|donate|sponsor|buymeacoffee|ko-fi/i.test(src))return
    const base=raw+repo+'/HEAD/'
    try{
      const url=new URL(src.replace(/^\/(?!\/)/,''),base)
      if(url.href.startsWith(base)&&/\.(png|webp|jpe?g|svg)$/i.test(url.pathname)||
         /^https:\/\/github\.com\/user-attachments\/assets\/[\da-f-]+$/i.test(url.href))paths.push(url.href)
    }catch{}
  }
  const files=tree.filter(f=>f.type==='blob'&&f.size<1500000).map(f=>f.path)
  // Prefer project branding, not individual game assets, badges or ads.
  const images=[...markdown.matchAll(/<img\b[^>]*?\bsrc=["']([^"']+)["']|!\[[^\]]*\]\(<?([^\s)>]+)/gi)].map(m=>m[1]||m[2])
  images.filter(p=>/(?:logo|ic_yuzu|ic_launcher|app[-_]?icon)\./i.test(p)).forEach(add)
  files.filter(p=>/\/mipmap-(?:xxx|xx|x)?hdpi\/ic_launcher\.(png|webp)$/i.test(p)).sort((a,b)=>b.length-a.length).forEach(add)
  files.filter(p=>/^(?:(?:docs|images|assets|\.github)\/){0,2}(logo|icon|app[-_]?icon)\./i.test(p)).forEach(add)
  images.forEach(add)
  files.filter(p=>/(?:^|\/)(?:ic_launcher(?:_foreground)?|app_icon|logo)\.(png|webp)$/i.test(p)).forEach(add)
  return [...new Set(paths)].slice(0,4)
}

async function get(url){
  const headers={'User-Agent':'Tinythumbs-app-refresh'}
  if(url.startsWith('https://api.github.com/')&&process.env.APP_GITHUB_TOKEN)
    headers.Authorization='Bearer '+process.env.APP_GITHUB_TOKEN
  const r=await fetch(url,{signal:AbortSignal.timeout(10000),headers})
  if(!r.ok)throw Error('GitHub '+r.status)
  return r
}
let sharp
async function picture(url){
  const r=await get(url)
  const mime=r.headers.get('content-type')?.split(';')[0]
  if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(mime))throw Error('Unsupported image')
  let size=0
  const parts=[]
  for await(const chunk of r.body){
    size+=chunk.length
    if(size>6000000)throw Error('Image too large')
    parts.push(chunk)
  }
  const bytes=Buffer.concat(parts)
  if(!size||mime==='image/svg+xml'&&/<script|<foreignObject|on\w+\s*=|<!entity/i.test(bytes.toString()))throw Error('Invalid image')
  const thumb=await sharp(bytes,{limitInputPixels:40000000}).rotate()
    .resize(480,320,{fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer()
  return 'data:image/webp;base64,'+thumb.toString('base64')
}
export async function refreshApp(repo,previous={},request=get,loadImage=picture){
  if(!validRepo(repo))throw Error('Invalid repository')
  const api='https://api.github.com/repos/'+repo
  const next={...previous}
  const [readme,tree,release]=await Promise.allSettled([
    request(raw+repo+'/HEAD/README.md').then(r=>r.text()),
    request(api+'/git/trees/HEAD?recursive=1').then(r=>r.json()),
    request(api+'/releases/latest').then(r=>r.json())
  ])
  if(release.value?.tag_name)next.version=release.value.tag_name.slice(0,48)
  if(next.image&&(readme.status==='rejected'||tree.status==='rejected'))return next
  const choices=candidates(repo,readme.value||'',tree.value?.tree||[])
  for(const source of choices){
    try{
      const image=await loadImage(source)
      return {...next,image,source}
    }catch{ /* Try the next project image before keeping the cached one. */ }
  }
  return next
}
// GAFT has a mix of project screenshots and setup guides. For a guide without
// a GitHub repository, only use its GAFT preview. Keep successful thumbnails
// between runs so that the scheduled job needn't refetch the entire library.
export async function listingMedia(app,previous={},loadImage=picture,fallback=refreshApp){
  if(previous.version)previous={image:previous.image,source:previous.source}
  if(previous.image&&previous.source&&(!app.preview||app.preview===previous.source))return previous
  if(app.preview){
    try{return {image:await loadImage(app.preview),source:app.preview}}
    catch{if(previous.image)return previous}
  }
  const media=app.repo&&!app.unavailable&&app.type!=='Games'?await fallback(app.repo,previous):previous
  // Only the hand-picked repositories get a release check on every pass.
  const {image,source}=media
  return image?{image,source}:{}
}

// Original pixel icons for listings that don't publish usable artwork.
// Draw on a 32 px grid to match the desktop sprites.
const icons={
  giraffic:['#602653','#ffa053',
    '<path fill="white" d="M5 7h9v2h4V7h9v17h-9v2h-4v-2H5z"/><path d="M7 9h6v6H7zm12 8h6v5h-6z"/><path fill="#602653" d="M15 10h2v14h-2zM7 17h6v2H7zm0 4h4v1H7zM19 9h6v2h-6zm0 4h5v2h-5z"/>'],
  'ffxii-thor-companion':['#212857','#70dfff',
    '<path d="M14 4h4v3h3v3h2v8h-2v3h-2v3h-2v4h-2v-4h-2v-3h-2v-3H9v-8h2V7h3z"/><path fill="#3883d8" d="M16 8h2v4h3v5h-2v4h-2v3h-1z"/><path fill="white" d="M12 10h2V8h2v4h-2v5h-2zM5 17h1v2h2v1H6v2H5v-2H3v-1h2zm20-12h1v2h2v1h-2v2h-1V8h-2V7h2z"/>'],
  'rerac-for-android-dual-screen-mod':['#233b52','#ffc554',
    '<path d="M6 5h3v6h5V5h3v2h2v8h-2v2h-3v10H9V17H6v-2H4V7h2z"/><path fill="#233b52" d="M11 22h2v3h-2z"/><path fill="#6ee8df" d="M23 11h3v4h3v3h-3v4h-3v-4h-3v-3h3zm-5 12h3v3h-3z"/>'],
  'dualscreen-launcher':['#392575','#9ddfff',
    '<path d="M5 4h22v10H5zm0 13h22v11H5z"/><path fill="#392575" d="M7 6h18v6H7zm0 13h18v7H7z"/><path fill="#99f171" d="M14 6h2v1h2v1h2v2h-2v1h-2v1h-2zM9 21h3v3H9zm5 0h4v3h-4zm6 0h3v3h-3z"/>'],
  'fallout-4':['#17382e','#9aef8c',
    '<path d="M4 7h24v18H4z"/><path fill="#17382e" d="M6 9h15v14H6zm17 1h3v3h-3zm0 5h3v2h-3zm0 4h3v3h-3z"/><path d="M7 16h3v-2h2v-3h2v7h1v-3h2v1h3v2h-4v3h-3v-5h-1v2H7z"/>']
}
function illustratedIcon(slug){
  const [bg,ink,drawing]=icons[slug]
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 32 32" fill="'+ink+'"><path fill="'+bg+'" d="M3 0h26v1h2v2h1v26h-1v2h-2v1H3v-1H1v-2H0V3h1V1h2z"/>'+drawing+'</svg>'
  return {image:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64'),illustration:true}
}
// Draw a cartridge or disk label when a project has no preview. Only initials
// from a restricted character set go into the image.
export function projectIcon(app){
  const initials=app.name.toUpperCase().match(/[A-Z0-9]+/g)?.slice(0,3).map(word=>word[0]).join('')||'DS'
  const seed=Array.from(mediaKey(app)).reduce((n,c)=>(31*n+c.charCodeAt(0))>>>0,0)
  const ink=['#62eed0','#ffe281','#f9a2cf','#9bbaff','#c4ff8c','#ffad83'][seed%6]
  const shell=app.type==='Games'?'M4 2H27L30 5V30H2V2Z M8 25H24V30H8Z':'M2 2H26L30 6V30H2Z M10 2H22V8H10Z'
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="192" height="192">'+
    '<path fill="#231f40" d="'+shell+'" fill-rule="evenodd"/><path fill="'+ink+'" d="M5 9H27V23H5Z"/>'+
    '<path fill="#7269a1" d="M6 4H9V6H6ZM23 4H26V6H23ZM4 25H6V28H4ZM26 25H28V28H26Z"/>'+
    '<text x="16" y="19" fill="#231f40" font-family="monospace" text-anchor="middle" font-size="10" font-weight="bold">'+initials+'</text></svg>'
  return {image:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64'),illustration:true}
}
async function run(){
  sharp=createRequire(import.meta.url)('sharp')
  const apps=JSON.parse(await readFile('data/apps.json','utf8'))
  const gaft=JSON.parse(await readFile(process.argv[3]||'data/gaft.json','utf8'))
  const file=process.argv[2]||'data/app-media.json'
  const previous=JSON.parse(await readFile(file,'utf8').catch(()=> '{}'))
  const output={}
  const curated=new Set(apps.map(a=>a[2]))
  const projects=directory(apps,gaft.entries,gaft.feeds)
  async function refresh(app){
    const key=mediaKey(app)
    const cached=previous[key]
    output[key]=curated.has(key)?await refreshApp(key,cached):await listingMedia(app,cached)
    if(!output[key].source)output[key]=Object.hasOwn(icons,app.slug)?illustratedIcon(app.slug):projectIcon(app)
    const {source,version}=output[key]
    console.log(key,version||'',source||(output[key].illustration?'pixel illustration':'theme icon'))
  }
  for(let i=0;i<projects.length;i+=3)await Promise.all(projects.slice(i,i+3).map(refresh))
  const sorted=Object.fromEntries(projects.map(mediaKey).map(key=>[key,output[key]]))
  await writeFile(file+'.tmp',JSON.stringify(sorted)+'\n')
  await rename(file+'.tmp',file)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
