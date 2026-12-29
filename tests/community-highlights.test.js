import test from 'node:test'
import assert from 'node:assert/strict'
import {communityHighlights} from '../assets/community-highlights.js'
import {parseFeed} from '../scripts/parse.js'

const now=Date.parse('2026-12-29T20:00Z')
const dated=days=>new Date(now-days*86400000).toISOString()
const story=(name,days,extra={})=>({
  title:name+' announced',date:dated(days),url:'https://news.example/post?id='+encodeURIComponent(name),
  source:'editor',category:'Announcements',...extra
})
const clip=(id,days,views)=>story('Video '+id,days,{
  category:'Reviews',url:'https://youtu.be/'+id.padEnd(11,'0'),views
})

test('four highlights use the newest eligible posts and separate weekly winners',()=>{
  const latest=story('AYN Thor',1), video=clip('fresh',0,1)
  const popular=story('Retroid Pocket Flip 3',5), watched=clip('popular',6,2000)
  const picks=communityHighlights([
    popular,clip('second',2,50),story('Miyoo Mini',3,{score:10}),video,latest,watched,
    story('Unrelated printer',0),story('Retroid Pocket Flip 3 preorders',4,{source:'other',category:'Features'}),
    story('Retroid Pocket Flip 3 launch',6,{source:'other'}),
    story('Retroid Pocket Flip 2',4,{source:'older-model'}),clip('old',8,9000)
  ],now)
  assert.deepEqual(picks.map(p=>p.label),['Freshest Headline','Hot off the GPU','Talk of the threads','Top snack and drink companion'])
  assert.deepEqual(picks.map(p=>p.item),[latest,video,popular,watched])
  assert.equal(picks[2].coverage,2)
})

test('weekly picks skip duplicate links and honor the seven-day cutoff',()=>{
  const newest=clip('abc',0,3000), announcement=story('AYN Odin 3',1)
  const cutoff=clip('cutoff',7,20)
  const picks=communityHighlights([newest,announcement,cutoff,clip('late',7.00001,500),
    {...newest,url:'https://youtube.com/watch?v=abc00000000',category:'Announcements'},
    {...announcement,url:announcement.url+'&utm_source=rss'},clip('future',-1,10000)
  ],now)
  assert.deepEqual(picks.map(p=>p.item),[announcement,newest,undefined,cutoff])
})

test('cached videos without views use topic coverage and sparse feeds keep empty slots',()=>{
  const popular={...clip('retro',5),title:'Anbernic RG47G1 hands on'}
  const picks=communityHighlights([clip('latest',0),clip('recent',2),popular,
    story('Anbernic RG 47G1',4,{source:'other',category:'Features'}),story('Steam Deck',10)
  ],now)
  assert.equal(picks[3].item,popular)
  assert.equal(picks[2].item,undefined)
  assert.equal(communityHighlights([],now).filter(p=>!p.item).length,4)
})

test('RSS and Atom retain video views and comment counts without inventing missing metrics',()=>{
  const feed=(url,stats)=>parseFeed(`<entry><title>New handheld</title><link href="${url}"/>
    <published>${dated(1)}</published>${stats}</entry>`,'https://example.org/feed')[0]
  const stats='<media:community><media:statistics views="194639"/></media:community><slash:comments>7</slash:comments>'
  assert.equal(feed('https://youtu.be/abc00000000',stats).views,194639)
  const article=feed('https://example.org/news',stats)
  assert.equal(article.views,undefined)
  assert.equal(article.comments,7)
  assert.equal(feed('https://youtu.be/abc00000000','').views,undefined)
  assert.equal(feed('https://youtu.be/abc00000000','<media:statistics views="0"/>').views,0)
})
