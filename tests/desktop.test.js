import test from 'node:test'
import assert from 'node:assert/strict'
import {readWindow,saveWindow,fitWindow,desktopState,restoreDesktop,windowViews,restoreScroll} from '../assets/desktop.js'

test('only opted-in window controls and individual scroll offsets survive refresh',()=>{
  const pane={scrollTop:123,querySelectorAll:()=>[{scrollTop:55}]}
  const win={pane,app:{snapshot:()=>({query:'mini',sort:'Top rated'})}}
  const hidden={pane,app:{},pendingScroll:{top:440,inner:[]}}
  const contact={pane,app:{message:'private draft'}}
  const views=windowViews(new Map([['consoles',win],['community',hidden],['contact',contact]]))
  assert.deepEqual(JSON.parse(JSON.stringify(views)),{
    consoles:{controls:{query:'mini',sort:'Top rated'},scroll:{top:123,inner:[55]}},
    community:{scroll:{top:440,inner:[]}},
    contact:{scroll:{top:123,inner:[55]}}
  })
})

test('scroll waits for a visible, loaded pane and applies once',()=>{
  const article={scrollTop:0}
  const pane={clientHeight:0,scrollTop:0,querySelectorAll:()=>[article]}
  const win={pane,pendingScroll:{top:12,inner:[555]}}
  restoreScroll(win)
  assert.equal(pane.scrollTop,0)
  win.loading=true
  pane.clientHeight=200
  restoreScroll(win)
  assert.equal(article.scrollTop,0)
  win.loading=false
  restoreScroll(win)
  assert.equal(pane.scrollTop,12)
  assert.equal(article.scrollTop,555)
  article.scrollTop=90
  restoreScroll(win)
  assert.equal(article.scrollTop,90)
})

const rect={left:200,top:100,width:800,height:560}
const apps=[['consoles'],['community'],['info'],['search']]

test('reload preserves taskbar order, focused app, minimized windows and full screen',()=>{
  const [consoles,community,info,search]=apps.map(([id])=>({id}))
  const windows=new Map([consoles,community,info,search].map(win=>[win.id,win]))
  windows.delete('search')
  info.minimized=true
  const state=desktopState(windows,[info,consoles,community],true)
  const saved=restoreDesktop(JSON.parse(JSON.stringify(state)),apps)
  assert.deepEqual(saved.tasks,['consoles','community','info'])
  assert.deepEqual(saved.stack,['info','consoles','community'])
  assert.equal(saved.active,'community')
  assert.deepEqual([...saved.minimized],['info'])
  assert.equal(saved.full,true)
})

test('desktop maximization stays per window, independent of tabbed full screen',()=>{
  const consoles={id:'consoles',maximized:true,minimized:true}
  const community={id:'community'}
  const order=[consoles,community]
  const windows=new Map(order.map(win=>[win.id,win]))
  for(const full of [true,false]){
    const state=desktopState(windows,order,full)
    const saved=restoreDesktop(state,apps)
    assert.deepEqual([...saved.maximized],['consoles'])
    assert.equal(saved.active,'community')
    assert.equal(saved.full,full)
    delete state.maximized
    assert.equal(restoreDesktop(state,apps).maximized.size,0)
  }
})

test('an empty desktop stays empty and minimized apps remain inactive',()=>{
  const empty=restoreDesktop(desktopState(new Map(),[],false),apps)
  assert.deepEqual(empty.tasks,[])
  assert.equal(empty.active,undefined)
  const info={id:'info',minimized:true}
  const saved=restoreDesktop(desktopState(new Map([['info',info]]),[info],false),apps)
  assert.equal(saved.active,undefined)
  assert.deepEqual(saved.tasks,['info'])
})

test('new links and invalid sessions fall back to routing, and obsolete apps are skipped',()=>{
  assert.equal(restoreDesktop(undefined,apps),undefined)
  assert.equal(restoreDesktop({tasks:['info'],stack:[],minimized:[]},apps),undefined)
  const tasks=['community','community','obsolete']
  const saved=restoreDesktop({tasks,stack:tasks,minimized:[]},apps)
  assert.deepEqual(saved.tasks,['community'])
  assert.equal(saved.active,'community')
})

test('window layouts survive serialization independently for each app',()=>{
  const storage=new Map()
  const save=(key,value)=>storage.set(key,JSON.stringify(value))
  const read=(key,fallback)=>storage.has(key)?JSON.parse(storage.get(key)):fallback
  const other={left:16,top:52,width:460,height:480}
  saveWindow({id:'community',rect},save)
  saveWindow({id:'info',rect:other},save)
  assert.deepEqual(readWindow('community',read).rect,rect)
  assert.deepEqual(readWindow('info',read).rect,other)
  assert.deepEqual(readWindow('search',read),{})
})

test('temporary viewport constraints do not shrink the stored rectangle',()=>{
  const win={rect}
  assert.deepEqual(fitWindow(win,850,600),{...rect,left:50,top:40})
  assert.deepEqual(fitWindow(win,780,500),{left:0,top:0,width:780,height:500})
  assert.deepEqual(fitWindow(win,780,500,162),{left:162,top:0,width:618,height:500})
  assert.deepEqual(fitWindow(win,1100,800),rect)
})

test('height maximization retains the previous vertical bounds and the latest width',()=>{
  let saved
  saveWindow({id:'info',rect:{...rect,top:0,height:900},restoreHeight:{top:100,height:560}},(_,value)=>saved=value)
  const win=readWindow('info',()=>saved)
  assert.deepEqual(fitWindow(win,1100,750),{...rect,top:0,height:750})
  assert.deepEqual(win.restoreHeight,{top:100,height:560})
  assert.deepEqual(fitWindow({...win,restoreHeight:null},1100,750),rect)
})

test('invalid window settings fall back to the default layout',()=>{
  for(const value of [null,{},false,{...rect,left:-5},{...rect,height:0},{...rect,width:'500'}]){
    assert.deepEqual(readWindow('info',()=>value),{})
  }
})
