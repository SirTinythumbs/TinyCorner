import test from 'node:test'
import assert from 'node:assert/strict'
import {viewerId,viewerTab,readerLink,videoUrl,savedVideo,playbackPosition,videoProgress} from '../assets/reader.js'
import {articleIndex,handle} from '../supabase/functions/reader/index.js'
import {parseFeed} from '../scripts/parse.js'

const id='aB3_Cd-Ef01'
const url='https://news.example.org/story'
test('only recognized YouTube videos go to TinyMediaPlayer and autoplay requires an explicit visit',()=>{
  for(const link of ['https://youtu.be/'+id,'https://youtube.com/watch?v='+id,'https://m.youtube.com/shorts/'+id]){
    assert.equal(viewerId(link),'player')
    assert.equal(videoUrl(link),'https://www.youtube.com/embed/'+id+'?playsinline=1')
  }
  assert.equal(videoUrl('https://youtu.be/'+id+'?t=1m25s&list=xyz',true),
    'https://www.youtube.com/embed/'+id+'?playsinline=1&autoplay=1&start=85')
  for(const link of [url,'https://youtube.com.example.org/watch?v='+id,'https://youtube.com/@channel']){
    assert.equal(viewerId(link),'reader')
    assert.equal(videoUrl(link),'')
  }
})

test('TinyMediaPlayer restores only the current video, including from older tabbed sessions',()=>{
  const first={url:'https://youtu.be/'+id,title:'First'}
  const second={url:'https://youtu.be/12345678901',title:'Second'}
  const saved={tabs:[first,second],active:1}
  assert.equal(savedVideo(saved).url,second.url)
  assert.equal(savedVideo({...saved,video:first}).url,first.url)
  assert.equal(savedVideo({video:second}).title,'Second')
  assert.equal(savedVideo({video:{url}}),undefined)
  assert.equal(savedVideo({}),undefined)
})

test('refresh restores the elapsed time instead of the initial link timestamp without autoplay',()=>{
  const video={url:'https://youtu.be/'+id+'?t=15',position:92.8}
  const restored=savedVideo(JSON.parse(JSON.stringify({video})))
  const embed=new URL(videoUrl(restored.url,false,restored.position,'https://tinythumbs.blog'))
  assert.equal(embed.origin,'https://www.youtube.com')
  assert.equal(embed.searchParams.get('start'),'92')
  assert.equal(embed.searchParams.get('origin'),'https://tinythumbs.blog')
  assert.equal(embed.searchParams.get('enablejsapi'),'1')
  assert.equal(embed.searchParams.has('autoplay'),false)
  assert.equal(new URL(videoUrl(video.url,false,0)).searchParams.has('start'),false)
  assert.equal(savedVideo({video:{...video,position:-1}}).position,undefined)
})
test('resume tracks playing and paused seeks, survives repeat reloads, and resets at the end',()=>{
  assert.equal(playbackPosition(20,1,45.5),45.5)
  assert.equal(playbackPosition(45,2,12),12)
  for(const state of [-1,3,5,undefined])assert.equal(playbackPosition(45,state,0),45)
  assert.equal(playbackPosition(45,1,NaN),45)
  assert.equal(playbackPosition(45,0,60),0)
})

test('per-video progress survives new sessions, alternate YouTube links, rewinds and completion',()=>{
  const values=new Map()
  const storage=()=>({getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)})
  const a='https://youtu.be/'+id,b='https://www.youtube.com/watch?v=12345678901'
  const first=videoProgress(storage)
  assert.equal(first.restore({url:a}),undefined)
  first.save(a,121.7)
  first.save(b,52)
  const reopened=videoProgress(storage)
  assert.equal(reopened.restore({url:'https://www.youtube.com/watch?v='+id+'&t=20'}),121.7)
  reopened.save(a,8)
  assert.equal(first.restore({url:a,position:121.7}),8)
  reopened.save(a,0)
  assert.equal(first.restore({url:a}),0)
  assert.equal(first.restore({url:b}),52)
  assert.equal(values.size,2)
})

test('legacy progress migrates and blocked storage still allows switching within a page',()=>{
  const a='https://youtu.be/'+id
  const memory=videoProgress(()=>{throw Error('Storage disabled')})
  assert.equal(memory.restore({url:a,position:87}),87)
  assert.equal(memory.restore({url:a}),87)
  memory.save(a,120)
  memory.save(a,NaN)
  assert.equal(memory.restore({url:a}),120)
})

test('tab restoration keeps article details and rejects invalid or mismatched rows',()=>{
  const article={url,title:'A story',publisher:'News',summary:'Feed summary',date:'2026-12-01',top:980}
  assert.deepEqual(viewerTab('reader',article),article)
  assert.equal(viewerTab('player',article),undefined)
  assert.equal(viewerTab('reader',{url:'https://youtu.be/'+id}),undefined)
  assert.equal(viewerTab('reader',{url:'javascript:void(0)'}),undefined)
  assert.equal(viewerTab('reader',{url,top:-1}).top,0)
})
test('inline links resolve against the publisher and ignore unsafe targets',()=>{
  assert.equal(readerLink('/related',url),'https://news.example.org/related')
  assert.equal(readerLink('//other.example.org/video',url),'https://other.example.org/video')
  for(const href of ['','javascript:alert(1)','data:text/html,abc','https://u:p@example.org/'])assert.equal(readerLink(href,url),'')
})
test('reader lookup accepts only listed stories on enabled publisher domains',async()=>{
  const publishers=[{active:true,url:'https://example.org/',id:'one'},{active:false,url,id:'two'}]
  const allowed=articleIndex({one:[{url},{url:'https://example.org.fake.com/story'},{url:'https://notexample.org/'}],two:[{url:url+'2'}]},publishers)
  assert.deepEqual([...allowed],[url])
  const req=new Request('https://example.com/reader?url='+encodeURIComponent(url+'3'),{headers:{Origin:'https://tinythumbs.blog'}})
  const keys={default:'test-app'}
  assert.equal((await handle(req,async()=>allowed,keys)).status,403)
  const preflight=new Request(req.url,{method:'OPTIONS',headers:req.headers})
  assert.equal((await handle(preflight)).headers.get('Access-Control-Allow-Headers'),'apikey')
  req.headers.set('apikey',keys.default)
  assert.equal((await handle(req,async()=>allowed,keys)).status,404)
  assert.equal((await handle(new Request(req.url),async()=>allowed)).status,403)
})
test('feed summaries are short and readable when an article is unavailable',()=>{
  const [row]=parseFeed('<item><title>News</title><description><![CDATA[<b>Details</b> &amp; more]]></description><link>'+url+'</link><pubDate>2026-12-01</pubDate></item>',url)
  assert.equal(row.summary,'Details & more')
})
