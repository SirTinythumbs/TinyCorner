import test from 'node:test'
import assert from 'node:assert/strict'
import {infoMarkup,topics} from '../info.js'

const render=text=>infoMarkup(text,s=>s.replaceAll('<','&lt;'),(url,label)=>`<a href="${url}">${label}</a>`)
test('Info retains license credits and headings',()=>{
  const html=render(topics.find(t=>t.key==='assetSources').text)
  assert.equal(html.match(/<a /g).length,3)
  assert.match(html,/<h2>Product photos<\/h2>/)
  assert.equal(render(''),'')
})
test('Info treats HTML and unsafe links as text',()=>{
  const html=render('## <script>\n[bad](javascript:alert) [<img>](https://example.com)')
  assert.doesNotMatch(html,/<script|<img|href="javascript/)
  assert.match(html,/<a href="https:\/\/example.com\/">&lt;img>/)
})
