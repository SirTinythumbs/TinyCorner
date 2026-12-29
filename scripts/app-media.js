// Only public GitHub metadata and image files. Never run code from app repos.
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const raw='https://raw.githubusercontent.com/'
const allowedRepo=/^[\w.-]+\/[\w.-]+$/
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
  files.filter(p=>/\/mipmap-xxxhdpi\/ic_launcher\.(png|webp)$/i.test(p)).forEach(add)
  files.filter(p=>/^(?:(?:docs|images|assets|\.github)\/){0,2}(logo|icon|app[-_]?icon)\./i.test(p)).forEach(add)
  images.forEach(add)
  return [...new Set(paths)].slice(0,4)
}

async function get(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(10000),headers:{'User-Agent':'Tinythumbs-app-refresh'}})
  if(!r.ok)throw Error('GitHub '+r.status)
  return r
}
async function picture(url){
  const r=await get(url)
  const mime=r.headers.get('content-type')?.split(';')[0]
  if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(mime))throw Error('Unsupported image')
  let size=0
  const parts=[]
  for await(const chunk of r.body){
    size+=chunk.length
    if(size>1500000)throw Error('Image too large')
    parts.push(chunk)
  }
  const bytes=Buffer.concat(parts)
  if(!size||mime==='image/svg+xml'&&/<script|<foreignObject|on\w+\s*=|<!entity/i.test(bytes.toString()))throw Error('Invalid image')
  return 'data:'+mime+';base64,'+bytes.toString('base64')
}
export async function refreshApp(repo,previous={},request=get,loadImage=picture){
  if(!allowedRepo.test(repo))throw Error('Invalid repository')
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
async function run(){
  const apps=JSON.parse(await readFile('data/apps.json','utf8'))
  const file=process.argv[2]||'data/app-media.json'
  const previous=JSON.parse(await readFile(file,'utf8').catch(()=> '{}'))
  const output={}
  for(const [,,repo] of apps){
    output[repo]=await refreshApp(repo,previous[repo])
    const {source,version}=output[repo]
    console.log(repo,version||'',source||'theme icon')
  }
  await writeFile(file,JSON.stringify(output)+'\n')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
