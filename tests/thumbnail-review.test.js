import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {thumbnailReview} from '../scripts/thumbnail-review.js'
import {frontViews} from '../assets/front-views.js'
import {thumbnailSize} from '../assets/backdrops.js'

const devices=[{id:'one',name:'One'},{id:'two',name:'Two'}]
async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'tinythumbs-review-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const file=pathToFileURL(join(dir,'thumbnail-redo.json'))
  const host='127.0.0.1:4317'
  function request(query='',headers={},method=query?'PUT':'GET'){
    const req={method,headers:{host,origin:'http://'+host,'x-tinythumbs':'1',...headers}}
    const res={
      status:200,setHeader(){},
      writeHead(status){this.status=status;return this},
      end(body){this.body=body&&JSON.parse(body)}
    }
    thumbnailReview(devices,file)(req,res,new URLSearchParams(query))
    return res
  }
  return {file,request}
}

test('review flags persist across sessions and updates only affect the selected device',async t=>{
  const {request,file}=await setup(t)
  assert.deepEqual(request().body,{devices,marked:[]})
  for(const id of ['two','one','two'])assert.equal(request('id='+id+'&redo=1').status,200)
  assert.deepEqual(JSON.parse(await readFile(file)),['one','two'])
  assert.deepEqual(request('id=two&redo=0').body.marked,['one'])
  assert.deepEqual(request().body.marked,['one'])
  assert.deepEqual(request('id=one&redo=0').body.marked,[])
})

test('review only accepts explicit same-origin changes for catalog IDs',async t=>{
  const {request}=await setup(t)
  const query='id=one&redo=1'
  assert.equal(request(query,{origin:'https://tinythumbs.blog'}).status,403)
  assert.equal(request(query,{'x-tinythumbs':undefined}).status,403)
  assert.equal(request(query,{},'POST').status,403)
  assert.equal(request('id=other&redo=1').status,400)
  assert.equal(request('id=one&redo=maybe').status,400)
  assert.deepEqual(request().body.marked,[])
})

test('a damaged review file is never silently replaced',async t=>{
  const {file,request}=await setup(t)
  await writeFile(file,'bad data')
  assert.equal(request('id=one&redo=1').status,500)
  assert.equal(await readFile(file,'utf8'),'bad data')
})

// Read the WebP canvas size without decoding the image or installing a codec.
function webpSize(bytes){
  assert.equal(bytes.toString('ascii',8,12),'WEBP')
  switch(bytes.toString('ascii',12,16)){
    case 'VP8 ':return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff]
    case 'VP8L':{
      const size=bytes.readUInt32LE(21)
      return [(size&0x3fff)+1,((size>>>14)&0x3fff)+1]
    }
    case 'VP8X':return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1]
    default:assert.fail('Unknown WebP header')
  }
}

test('each bundled thumbnail keeps a single intact image with its own crop in every view',async()=>{
  const photos=JSON.parse(await readFile(new URL('../data/photos.json',import.meta.url)))
  const views=frontViews(photos,path=>'/'+path)
  const masks=new Set()
  for(const [id,view] of Object.entries(views)){
    const bytes=await readFile(new URL('../assets/devices/'+id+'.webp',import.meta.url))
    const [width,height]=webpSize(bytes)
    assert.equal(photos[id][4],360*height/width,id)
    for(let n=0;n<2;n++){
      const html=view.render(id)
      assert.equal(html.match(/<image /g)?.length,1)
      assert.match(html,/<svg [^>]*preserveAspectRatio="xMidYMid meet"/)
      assert.match(html,/<image [^>]*preserveAspectRatio="xMidYMid meet"/)
      assert.doesNotMatch(html,/matrix|foreignObject|scale\(|skew[XY]\(/)
      const mask=html.match(/clipPath id="([^"]+)"/)[1]
      assert(!masks.has(mask))
      masks.add(mask)
      assert(html.includes('url(#'+mask+')'))
      assert(html.includes(view.url))
    }
  }
})

test('thumbnail sizes balance visible area across tall, square and wide screens',async()=>{
  const photos=JSON.parse(await readFile(new URL('../data/photos.json',import.meta.url)))
  const views=frontViews(photos,path=>'/'+path)
  const areas=Object.values(views).map(({ratio})=>{
    const height=Math.min(88,parseFloat(thumbnailSize(ratio)['--thumb-height']))
    return height*height*ratio
  })
  assert(Math.max(...areas)/Math.min(...areas)<1.5)
  assert(parseFloat(thumbnailSize(.65)['--thumb-height'])>parseFloat(thumbnailSize(2)['--thumb-height']))
})

test('only transparent margins on both sides of a store photo count as padding',()=>{
  const pixels=new Uint8ClampedArray(20*20*4)
  for(let y=6;y<14;y++)for(let x=1;x<17;x++)pixels[(y*20+x)*4+3]=255
  const size=thumbnailSize(1,pixels,20)
  assert.equal(size['--fill-x'],.9)
  assert.equal(size['--fill-y'],.4)
  assert.equal(size['--thumb-height'],thumbnailSize(2.25)['--thumb-height'])
  assert.deepEqual(thumbnailSize(1,pixels.fill(0),20),thumbnailSize(1))
})
