import test from 'node:test'
import assert from 'node:assert/strict'
import {articleImage,parseFeed} from '../scripts/parse.js'
import {fillThumbnails} from '../scripts/community-thumbnails.js'
import {storyImageUrl} from '../lib.js'
import cache from '../data/community-thumbnails.json' with {type:'json'}

const base='https://news.example/posts/'
const sources=[{id:'press',active:true,url:base,feed:base+'rss'}]
const post=(name,extra={})=>({url:base+name,date:'2026-12-30T00:00:00Z',...extra})
const parse=tags=>parseFeed(`<entry><title>Story</title><published>2026-12-30</published>
  <link href="${base}story"/>${tags}</entry>`,base)[0]

test('RSS and Atom select image enclosures, media thumbnails and embedded images',()=>{
  for(const tags of [
    '<media:content medium="image" url="cover.jpg"/>',
    '<link rel="enclosure" type="image/jpeg" href="cover.jpg"/>',
    '<enclosure url="cover.jpg" type="image/jpeg"/>',
    '<description><![CDATA[<img width="1" src="hit.gif"><img data-src="cover.jpg">]]></description>',
    '<summary>&lt;img src=&quot;cover.jpg&quot;&gt;</summary>',
    '<media:thumbnail height="30" url="author.png"/><content:encoded><img src="cover.jpg"></content:encoded>'
  ])assert.equal(parse(tags).thumbnail,base+'cover.jpg')
  assert.equal(parse('<media:content url="large.png"/><media:thumbnail url="//cdn.example/small.png"/>').thumbnail,'https://cdn.example/small.png')
  assert.equal(parse('<enclosure type="audio/mpeg" url="audio.mp3"/>').thumbnail,undefined)
  assert.equal(parse('<media:thumbnail url="http://cdn.example/photo.jpg"/>').thumbnail,undefined)
})

test('use smaller responsive variants only for the matching article photo',()=>{
  const featured='<media:content medium="image" url="full.jpg"/>'
  const other='<img src="other.jpg" srcset="small-other.jpg 300w">'
  const photo='<img src="full.jpg" srcset="full.jpg 1600w, small.jpg 320w, tiny.jpg 32w">'
  assert.equal(parse(featured+other).thumbnail,base+'full.jpg')
  assert.equal(parse(featured+other+photo).thumbnail,base+'small.jpg')
  assert.equal(parse(photo).thumbnail,base+'small.jpg')
})

test('publisher pages prefer Open Graph and fall back to Twitter cards or article body images',()=>{
  assert.equal(articleImage('<meta name="twitter:image" content="t.jpg"><meta content="/pic?w=320&amp;h=180" property="og:image">',base),'https://news.example/pic?w=320&h=180')
  assert.equal(articleImage("<meta name='twitter:image' content='image.webp'>",base),base+'image.webp')
  assert.equal(articleImage('<img src="banner.jpg"><article><img src="sprite.png"><img src="photo.jpg"></article>',base),base+'photo.jpg')
  assert.equal(articleImage('<img src="banner.jpg">',base),'')
})

test('cached previews only include public, reusable HTTPS links',()=>{
  for(const url of ['http://example.org/a.jpg','https://127.0.0.1/a.png','https://host.local/a.jpg',
    'https://user@news.example/p.jpg',base+'logo.png',base+'logo-dark.webp',base+'site-logo-320x120.png',
    base+'signed.jpg?jwt=temporary',base+'pixel.gif']){
    assert.equal(storyImageUrl(url),'')
  }
  assert.equal(storyImageUrl(base+'gkd-pixel-ii.jpg'),base+'gkd-pixel-ii.jpg')
  const retroid=base+'Retroid-Pocket-Classic-logo-rear-triggers-scaled.jpg'
  assert.equal(parse('<media:thumbnail url="'+retroid+'"/>').thumbnail,retroid)
  assert.equal(storyImageUrl('https://cdn.mos.cms.futurecdn.net/abc-1920-80.jpg'),'https://cdn.mos.cms.futurecdn.net/abc-320-80.jpg')
  for(const image of Object.values(cache))assert.equal(storyImageUrl(image),image)
})

test('scheduled refresh preserves existing images and looks up missing publisher pages once',async()=>{
  const items=[post('fresh'),post('fresh'),post('older'),post('cached'),post('feed',{thumbnail:base+'feed.png'}),
    post('external',{url:'https://news.example.other/story'}),post('video',{url:'https://youtu.be/abc00000000'})]
  const calls=[]
  const result=await fillThumbnails({press:items},sources,{
    previous:{press:[post('older',{thumbnail:base+'old.jpg'})]},cache:{[base+'cached']:base+'saved.jpg'},
    read:async(url,redirects)=>{calls.push([url,redirects]);return {body:'<meta property="og:image" content="photo.png">'}}
  })
  assert.deepEqual(calls,[[base+'fresh',0]])
  assert.deepEqual(result,{checked:1,found:1})
  assert.deepEqual(items.map(item=>item.thumbnail),['photo.png','photo.png','old.jpg','saved.jpg','feed.png'].map(x=>base+x).concat([undefined,undefined]))
})

test('failed lookups keep the post, back off, and retry on a later refresh',async()=>{
  const now=Date.now(),before={press:[post('one'),post('two')]}
  const read=async()=>{throw Error('Unavailable')}
  assert.equal((await fillThumbnails(before,sources,{now,limit:1,read})).checked,1)
  const news={press:[post('one')]}
  assert.equal((await fillThumbnails(news,sources,{now:now+3600000,previous:before,read})).checked,0)
  await fillThumbnails(news,sources,{now:now+86400000,read:async()=>({body:'<meta property="og:image" content="new.png">'})})
  assert.equal(news.press[0].thumbnail,base+'new.png')
  assert.equal(news.press[0].thumbnailChecked,undefined)
})
