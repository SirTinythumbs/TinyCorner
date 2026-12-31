// Cache the manufacturer's uncropped storefront image, without a canvas,
// masks or a review queue. Existing thumbnails stay untouched.
import {readFile,writeFile,access} from 'node:fs/promises'
import {accessoryMakers,makers} from '../shopping.js'

const dataFile=new URL('../data/accessories.json',import.meta.url)
const data=JSON.parse(await readFile(dataFile,'utf8'))
const hosts=new Set([...Object.keys(makers),...Object.keys(accessoryMakers)])
const formats=new Map([['image/jpeg','jpg'],['image/png','png'],['image/webp','webp']])
async function load(url){
  const result=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!result.ok)throw Error('HTTP '+result.status)
  return result
}

async function importPhoto(d){
  const product=new URL(d.url)
  if(!/^accessory-[a-z0-9-]+$/.test(d.id)||!hosts.has(product.host)||product.protocol!=='https:'||
    !/^\/products\/[\w-]+$/.test(product.pathname))throw Error('Expected a manufacturer product URL and accessory ID')
  if(d.thumbnail){
    if(![...formats.values()].some(ext=>d.thumbnail===d.id+'.'+ext))throw Error('Invalid thumbnail name')
    const path=new URL('../assets/devices/'+d.thumbnail,import.meta.url)
    if(await access(path).then(()=>true,()=>false))return false
  }
  const source=d.image||(await (await load(product.origin+product.pathname+'.js')).json()).featured_image
  if(!source)throw Error('No featured photo')
  const original=new URL(source,product)
  if(original.protocol!=='https:'||(original.origin!==product.origin&&original.host!=='cdn.shopify.com'))throw Error('Unknown image host')
  const size=new URL(original)
  size.searchParams.set('width','640')
  const response=await load(size)
  const ext=formats.get(response.headers.get('content-type')?.split(';')[0])
  if(!ext)throw Error('Unsupported image format')
  const bytes=new Uint8Array(await response.arrayBuffer())
  if(!bytes.length||bytes.length>8*1024*1024)throw Error('Unexpected image size')
  const name=d.id+'.'+ext
  await writeFile(new URL('../assets/devices/'+name,import.meta.url),bytes,{flag:'wx'})
  d.image=original.href
  d.thumbnail=name
  return true
}

let count=0
for(const product of data.products){
  try{if(await importPhoto(product))count++}
  catch(error){console.error(product.id,error.message);process.exitCode=1}
}
if(count){
  const json=JSON.stringify(data,null,2).replace(/\[\n\s+(".*?"(?:,\n\s+".*?")*)\n\s+\]/g,
    (_,list)=>'['+list.replaceAll(/,\n\s+/g,', ')+']')
  await writeFile(dataFile,json+'\n')
}
console.log('Imported',count,'accessory photos.')
