import test from 'node:test'
import assert from 'node:assert/strict'
import {videoPreview} from '../lib.js'
import {parseFeed} from '../scripts/parse.js'

test('Community derives the same YouTube preview from watch, short, live and embed links',()=>{
  const id='aB3_Cd-Ef01'
  for(const path of [
    'www.youtube.com/watch?list=abc&v='+id+'&t=20',
    'youtu.be/'+id+'?si=shared',
    'm.youtube.com/shorts/'+id,
    'youtube.com/live/'+id,
    'www.youtube-nocookie.com/embed/'+id
  ]){
    assert.equal(videoPreview('https://'+path).thumbnail,'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg')
  }
})

test('Community keeps articles, channels, playlists and invalid links as ordinary posts',()=>{
  for(const url of ['https://youtube.com/@creator','https://youtube.com/playlist?list=abc',
    'https://youtube.com/watch?v=short','https://youtube.com.example.org/watch?v=aB3_Cd-Ef01',
    'https://example.org/news?clip=example.mp4','https://twitch.tv/channel','invalid']){
    assert.equal(videoPreview(url,'https://example.org/image.jpg'),null)
  }
})

test('other video hosts and direct video files get a play icon even without a usable poster',()=>{
  for(const path of ['vimeo.com/123','player.vimeo.com/video/123','www.twitch.tv/videos/123',
    'clips.twitch.tv/abc','www.tiktok.com/@creator/video/123','www.dailymotion.com/video/abc',
    'example.org/video.MP4?download=1','example.org/clip.webm']){
    assert.deepEqual(videoPreview('https://'+path,'http://example.org/image.jpg'),{thumbnail:''})
  }
})

test('feed imports keep safe media thumbnails for video links without storing article or redundant YouTube images',()=>{
  const parse=(url,image='https://img.example.org/video.jpg?w=320&amp;h=180')=>parseFeed(
    `<item><title>First look</title><link>${url}</link><pubDate>2026-01-01</pubDate>
      <media:thumbnail width="320" url="${image}"/></item>`,'https://example.org/feed')[0]
  const video=parse('https://vimeo.com/123')
  assert.equal(videoPreview(video.url,video.thumbnail).thumbnail,'https://img.example.org/video.jpg?w=320&h=180')
  assert.equal(parse(video.url,'http://img.example.org/video.jpg').thumbnail,undefined)
  assert.equal(parse('https://example.org/post').thumbnail,undefined)
  assert.equal(parse('https://youtu.be/aB3_Cd-Ef01').thumbnail,undefined)
})
