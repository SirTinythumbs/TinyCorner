import test from 'node:test'
import assert from 'node:assert/strict'
import {candidates,refreshApp} from '../scripts/app-media.js'

const repo='example/launcher'
const base='https://raw.githubusercontent.com/'+repo+'/HEAD/'
const tree=['packages/game/icons/icon.png','app/src/main/res/mipmap-xxxhdpi/ic_launcher.webp'].map(path=>({type:'blob',path,size:1200}))
const mock=markdown=>async url=>{
  if(url.endsWith('README.md'))return new Response(markdown)
  if(url.endsWith('latest'))return Response.json({tag_name:'v2.0'})
  return Response.json({tree})
}

test('app artwork prioritizes the project logo, skipping badges and game files',()=>{
  const markdown='![badge](badge.png) <img src="docs/logo.png"> ![preview](shots/home.png)'
  assert.deepEqual(candidates(repo,markdown,tree),[base+'docs/logo.png',base+tree[1].path,base+'shots/home.png'])
  assert.deepEqual(candidates(repo,'![x](https://example.org/logo.png) ![x](../../other.png)',[tree[0]]),[])
})
test('failed logo lookup falls back to the launcher icon and updates release information',async()=>{
  const result=await refreshApp(repo,{},mock('![logo](logo.png)'),async url=>{
    if(url.endsWith('logo.png'))throw Error('missing')
    return 'image'
  })
  assert.deepEqual(result,{image:'image',source:base+tree[1].path,version:'v2.0'})
})
test('unavailable sources keep previous artwork or leave new apps on theme icons',async()=>{
  const failed=async()=>{throw Error('unavailable')}
  const cached={image:'cached',version:'v1.0'}
  assert.deepEqual(await refreshApp(repo,cached,failed,failed),cached)
  assert.deepEqual(await refreshApp(repo,{},failed,failed),{})
})
